import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { crearCuentas, DURACION, ErrorDeCuenta } from './cuentas.js';
import { crearLimite } from './limite.js';
import * as paginas from './paginas.js';
import { interpretar, RespuestaNoValida, siguiente, visibles } from './preguntas.js';
import { crearViajes } from './viajes.js';

const TIPOS = { '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const carpeta = new URL('./publico/', import.meta.url);
const publico = new Map(
  readdirSync(carpeta)
    .filter((n) => TIPOS[extname(n)])
    .map((n) => [`/publico/${n}`, { tipo: TIPOS[extname(n)], cuerpo: readFileSync(new URL(n, carpeta)) }]),
);

const CABECERAS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'Content-Security-Policy':
    "default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};

async function leerFormulario(req) {
  let cuerpo = '';
  for await (const trozo of req.setEncoding('utf8')) {
    cuerpo += trozo;
    if (cuerpo.length > 10_000) return null;
  }
  return new URLSearchParams(cuerpo);
}

const leerTestigo = (req) => /(?:^|;\s*)sesion=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];

// Solo se aceptan formularios enviados desde esta misma web.
function mismoOrigen(req) {
  const sitio = req.headers['sec-fetch-site'];
  if (sitio) return sitio === 'same-origin';
  return URL.parse(req.headers.origin ?? '')?.host === req.headers.host;
}

export function crearServidor(almacen, { limite = crearLimite() } = {}) {
  const cuentas = crearCuentas(almacen.db);
  const viajes = crearViajes(almacen.db);

  async function atender(req, res) {
    const enviar = (estado, tipo, cuerpo, extra = {}) => {
      res.writeHead(estado, { ...CABECERAS, 'Content-Type': tipo, 'Cache-Control': 'no-store', ...extra });
      res.end(cuerpo);
    };
    const html = (cuerpo, estado = 200) => enviar(estado, 'text/html; charset=utf-8', cuerpo);
    const texto = (estado, cuerpo) => enviar(estado, 'text/plain; charset=utf-8', cuerpo);
    const ir = (destino, extra) => {
      res.writeHead(303, { ...CABECERAS, 'Cache-Control': 'no-store', Location: destino, ...extra });
      res.end();
    };
    const galleta = (valor, segundos) => {
      const segura = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
      return { 'Set-Cookie': `sesion=${valor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${segundos}${segura}` };
    };

    const ruta = req.url.split('?')[0];
    const leer = req.method === 'GET' || req.method === 'HEAD';
    if (!leer && req.method !== 'POST') return texto(405, 'Método no permitido');

    if (leer && ruta === '/salud') {
      try {
        almacen.comprobar();
        return texto(200, 'ok');
      } catch (error) {
        console.error('Fallo al comprobar los datos:', error);
        return texto(503, 'error');
      }
    }
    if (leer && publico.has(ruta)) {
      const { tipo, cuerpo } = publico.get(ruta);
      return enviar(200, tipo, cuerpo, { 'Cache-Control': 'public, max-age=3600' });
    }

    const testigo = leerTestigo(req);
    const usuario = testigo && cuentas.quien(testigo);

    let datos;
    if (!leer) {
      if (!mismoOrigen(req)) return texto(403, 'Petición rechazada');
      datos = await leerFormulario(req);
      if (!datos) return enviar(413, 'text/plain; charset=utf-8', 'Demasiado grande', { Connection: 'close' });
    }
    const campo = (nombre) => datos.get(nombre) ?? '';

    if (ruta === '/entrar') {
      if (leer) return usuario ? ir('/') : html(paginas.entrada());
      // Nginx Proxy Manager pone aquí la dirección real del visitante.
      const origen = req.headers['x-real-ip'] ?? req.socket.remoteAddress;
      const nombre = campo('usuario').slice(0, 100);
      if (!limite.intentar(origen)) {
        return html(paginas.entrada({ nombre, error: 'Demasiados intentos. Espera 15 minutos y prueba otra vez.' }), 429);
      }
      const nuevo = await cuentas.entrar(nombre, campo('clave').slice(0, 200));
      if (!nuevo) return html(paginas.entrada({ nombre, error: 'El usuario o la contraseña no son correctos.' }), 401);
      limite.perdonar(origen);
      if (testigo) cuentas.salir(testigo);
      return ir('/', galleta(nuevo, DURACION));
    }

    if (!usuario) return ir('/entrar');

    if (!leer && ruta === '/salir') {
      cuentas.salir(testigo);
      return ir('/entrar', galleta('', 0));
    }
    if (leer && ruta === '/') return html(paginas.viajes(usuario, viajes.listar(usuario.id)));

    const enViaje = /^\/viajes\/(nuevo|\d{1,15})(?:\/([a-z]+))?$/.exec(ruta);
    if (enViaje) {
      const [, id, idPregunta] = enViaje;
      const viaje = id === 'nuevo' ? { respuestas: {} } : viajes.ver(usuario.id, Number(id));
      if (!viaje) return texto(404, 'No encontrado');
      const falta = siguiente(viaje.respuestas);
      if (!idPregunta) {
        if (!leer) return texto(405, 'Método no permitido');
        return falta ? ir(`/viajes/${id}/${falta.id}`) : html(paginas.resumen(usuario, viaje));
      }
      // Un viaje nuevo empieza por la primera; en los demás, solo las que tocan según las respuestas.
      const q = visibles(viaje.respuestas).find((x) => x.id === idPregunta);
      if (!q || (!viaje.id && q !== falta)) return ir(`/viajes/${id}`);
      if (leer) return html(paginas.pregunta(usuario, viaje, q));
      try {
        const respuestas = { ...viaje.respuestas, [q.id]: interpretar(q, datos) };
        if (viaje.id) viajes.guardar(viaje.id, respuestas);
        return ir(`/viajes/${viaje.id ?? viajes.crear(usuario.id, respuestas)}`);
      } catch (error) {
        if (!(error instanceof RespuestaNoValida)) throw error;
        return html(paginas.pregunta(usuario, viaje, q, error.message), 400);
      }
    }

    if (usuario.admin && ruta.startsWith('/cuentas')) {
      const mostrar = (mensaje, estado) => html(paginas.cuentas(usuario, cuentas.listar(), mensaje), estado);
      if (leer && ruta === '/cuentas') return mostrar();
      try {
        if (!leer && ruta === '/cuentas') {
          const creado = await cuentas.crear(campo('usuario'), campo('clave'));
          return mostrar({ hecho: `Cuenta creada. Ya puedes pasarle a ${creado} su contraseña.` });
        }
        if (!leer && ruta === '/cuentas/clave') {
          const id = Number(campo('id'));
          await cuentas.cambiarClave(id, campo('clave'));
          // Si es la propia, su sesión también se ha cerrado.
          return id === usuario.id ? ir('/entrar') : mostrar({ hecho: 'Contraseña cambiada.' });
        }
      } catch (error) {
        if (!(error instanceof ErrorDeCuenta)) throw error;
        return mostrar({ error: error.message }, 400);
      }
    }
    return texto(404, 'No encontrado');
  }

  return createServer((req, res) => {
    atender(req, res).catch((error) => {
      console.error('Error al atender la petición:', error);
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Algo ha fallado');
    });
  });
}
