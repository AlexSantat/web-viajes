import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const inicio = readFileSync(new URL('./inicio.html', import.meta.url));

export function crearServidor(almacen) {
  return createServer((req, res) => {
    const responder = (estado, tipo, cuerpo) => {
      res.writeHead(estado, {
        'Content-Type': `${tipo}; charset=utf-8`,
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(cuerpo);
    };

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      return responder(405, 'text/plain', 'Método no permitido');
    }

    const ruta = req.url.split('?')[0];
    if (ruta === '/') return responder(200, 'text/html', inicio);
    if (ruta === '/salud') {
      try {
        almacen.comprobar();
        return responder(200, 'text/plain', 'ok');
      } catch (error) {
        console.error('Fallo al comprobar los datos:', error);
        return responder(503, 'text/plain', 'error');
      }
    }
    return responder(404, 'text/plain', 'No encontrado');
  });
}
