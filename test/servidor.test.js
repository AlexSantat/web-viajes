import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { abrirAlmacen } from '../src/almacen.js';
import { crearCuentas } from '../src/cuentas.js';
import { crearLimite } from '../src/limite.js';
import { crearServidor } from '../src/servidor.js';

async function arrancar(t, opciones) {
  const carpeta = mkdtempSync(join(tmpdir(), 'viajes-'));
  const almacen = abrirAlmacen(carpeta);
  await crearCuentas(almacen.db).crear('Ana', 'clave-de-ana', { admin: true });
  const servidor = crearServidor(almacen, opciones).listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  t.after(() => {
    servidor.close();
    rmSync(carpeta, { recursive: true });
  });
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const ver = (ruta, cookie = '') => fetch(base + ruta, { headers: { cookie }, redirect: 'manual' });
  const enviar = (ruta, datos, cookie = '', cabeceras = {}) =>
    fetch(base + ruta, {
      method: 'POST',
      body: new URLSearchParams(datos),
      headers: { cookie, 'sec-fetch-site': 'same-origin', ...cabeceras },
      redirect: 'manual',
    });
  const entrar = async (usuario, clave, cabeceras) => {
    const res = await enviar('/entrar', { usuario, clave }, '', cabeceras);
    return { res, cookie: res.headers.get('set-cookie')?.split(';')[0] };
  };
  return { almacen, ver, enviar, entrar };
}

test('la salud falla si los datos no están disponibles', async (t) => {
  const { almacen, ver } = await arrancar(t);
  assert.equal((await ver('/salud')).status, 200);
  almacen.cerrar();
  assert.equal((await ver('/salud')).status, 503);
});

test('sin sesión solo se ve la entrada', async (t) => {
  const { ver, enviar } = await arrancar(t);
  for (const ruta of ['/', '/cuentas', '/no-existe']) {
    const res = await ver(ruta);
    assert.equal(res.status, 303);
    assert.equal(res.headers.get('location'), '/entrar');
  }
  assert.equal((await enviar('/cuentas', { usuario: 'intruso', clave: '12345678' })).headers.get('location'), '/entrar');
  assert.equal((await ver('/entrar')).status, 200);
  assert.equal((await ver('/publico/estilo.css')).status, 200);
  assert.equal((await ver('/publico/../servidor.js')).status, 303);
});

test('entrar, ver lo propio y cerrar sesión', async (t) => {
  const { ver, enviar, entrar } = await arrancar(t);
  assert.equal((await entrar('ana', 'otra-clave')).res.status, 401);
  assert.equal((await entrar('nadie', 'otra-clave')).res.status, 401);

  const { res, cookie } = await entrar(' ANA ', 'clave-de-ana', { 'x-forwarded-proto': 'https' });
  assert.equal(res.status, 303);
  assert.match(res.headers.get('set-cookie'), /HttpOnly; SameSite=Lax; .*Secure/);
  assert.match(await (await ver('/', cookie)).text(), /Viajes de Ana</);

  await enviar('/salir', {}, cookie);
  assert.equal((await ver('/', cookie)).status, 303);
});

test('solo quien administra crea cuentas y cambia contraseñas', async (t) => {
  const { almacen, ver, enviar, entrar } = await arrancar(t);
  const ana = (await entrar('ana', 'clave-de-ana')).cookie;

  assert.equal((await enviar('/cuentas', { usuario: 'luis', clave: 'corta' }, ana)).status, 400);
  assert.equal((await enviar('/cuentas', { usuario: '<b>', clave: 'clave-de-luis' }, ana)).status, 400);
  assert.equal((await enviar('/cuentas', { usuario: 'Luis', clave: 'clave-de-luis' }, ana)).status, 200);
  assert.equal((await enviar('/cuentas', { usuario: 'LUIS', clave: 'clave-de-luis' }, ana)).status, 400);

  const luis = (await entrar('luis', 'clave-de-luis')).cookie;
  assert.equal((await ver('/cuentas', luis)).status, 404);
  assert.equal((await enviar('/cuentas', { usuario: 'eva', clave: 'clave-de-eva' }, luis)).status, 404);
  const { id } = almacen.db.prepare("SELECT id FROM usuarios WHERE entrada = 'luis'").get();
  assert.equal((await enviar('/cuentas/clave', { id: 1, clave: 'robada-robada' }, luis)).status, 404);

  assert.equal((await enviar('/cuentas/clave', { id, clave: 'clave-nueva' }, ana)).status, 200);
  assert.equal((await ver('/', luis)).status, 303);
  assert.equal((await entrar('luis', 'clave-de-luis')).res.status, 401);
  assert.equal((await entrar('luis', 'clave-nueva')).res.status, 303);
});

test('rechaza formularios de otras webs y cuerpos enormes', async (t) => {
  const { enviar, entrar } = await arrancar(t);
  const { cookie } = await entrar('ana', 'clave-de-ana');
  const datos = { usuario: 'eva', clave: 'clave-de-eva' };
  assert.equal((await enviar('/cuentas', datos, cookie, { 'sec-fetch-site': 'same-site' })).status, 403);
  assert.equal((await enviar('/cuentas', datos, cookie, { 'sec-fetch-site': '', origin: 'https://otra.example' })).status, 403);
  assert.equal((await enviar('/cuentas', { usuario: 'x'.repeat(20_000) }, cookie)).status, 413);
});

test('frena a quien prueba contraseñas, sin bloquear a los demás', async (t) => {
  const { entrar } = await arrancar(t, { limite: crearLimite({ maximo: 2 }) });
  const malo = { 'x-real-ip': '203.0.113.1' };
  const intentos = await Promise.all([1, 2, 3, 4].map(() => entrar('ana', 'fallo-fallo', malo)));
  assert.deepEqual(intentos.map(({ res }) => res.status).sort(), [401, 401, 429, 429]);
  assert.equal((await entrar('ana', 'clave-de-ana', malo)).res.status, 429);
  assert.equal((await entrar('ana', 'clave-de-ana', { 'x-real-ip': '203.0.113.2' })).res.status, 303);
});

test('un viaje se crea contestando y sigue la rama elegida', async (t) => {
  const { ver, enviar, entrar } = await arrancar(t);
  const { cookie } = await entrar('ana', 'clave-de-ana');
  const contestar = (ruta, datos) => enviar(ruta, datos, cookie);
  const destino = async (ruta) => (await ver(ruta, cookie)).headers.get('location');

  assert.equal((await contestar('/viajes/nuevo/quien', { valor: 'Con extraños' })).status, 400);
  assert.match(await (await ver('/', cookie)).text(), /Aún no tienes viajes/);

  const viaje = (await contestar('/viajes/nuevo/quien', { valor: 'Con amigos' })).headers.get('location');
  assert.equal(await destino(viaje), `${viaje}/cuantos`);
  const pasos = [
    ['cuantos', { adultos: 2, ninos: 1 }],
    ['medio', { valor: 'En coche' }],
    ['busca', { valor: 'Visitar una ciudad' }],
    ['ciudad', { valor: '<b>Granada</b>' }],
    ['gustos', [['valor', 'Comida'], ['valor', 'Cultura']]],
    ['alrededor', { valor: 'Solo la ciudad' }],
    ['salida', { valor: 'Madrid' }],
    ['fechas', { ida: '2027-03-05', vuelta: '2027-03-07' }],
    ['dinero', { valor: 'Normal' }],
    ['dormir', { valor: 'Hotel' }],
    ['paradas', { alt: 1 }],
    ['ritmo', { valor: 'Tranquilo' }],
    ['extra', { alt: 1 }],
  ];
  for (const [id, datos] of pasos) {
    assert.equal(await destino(viaje), `${viaje}/${id}`);
    assert.equal((await contestar(`${viaje}/${id}`, datos)).status, 303);
  }
  const resumen = await (await ver(viaje, cookie)).text();
  for (const x of ['2 adultos y 1 niño', 'Cultura, Comida', '5–7 de marzo de 2027', 'No hace falta', '&#60;b&#62;Granada']) {
    assert.ok(resumen.includes(x), x);
  }

  // Al cambiar de rama pregunta lo que falta y deja de mostrar lo de la anterior.
  await contestar(`${viaje}/busca`, { valor: 'Hacer una actividad' });
  assert.equal(await destino(viaje), `${viaje}/actividad`);
  await contestar(`${viaje}/actividad`, { valor: 'Entretenimiento' });
  assert.equal(await destino(viaje), `${viaje}/plan`);
  await contestar(`${viaje}/plan`, { valor: 'Teatro' });
  await contestar(`${viaje}/donde`, { alt: 1 });
  assert.doesNotMatch(await (await ver(viaje, cookie)).text(), /Granada/);
});

test('rechaza respuestas no válidas', async (t) => {
  const { enviar, entrar } = await arrancar(t);
  const { cookie } = await entrar('ana', 'clave-de-ana');
  const viaje = (await enviar('/viajes/nuevo/quien', { valor: 'Con amigos' }, cookie)).headers.get('location');
  const malas = [
    ['cuantos', { adultos: 0, ninos: 2 }],
    ['cuantos', { adultos: '-1', ninos: 0 }],
    ['fechas', { ida: '2027-03-07', vuelta: '2027-03-05' }],
    ['fechas', { ida: '2027-02-30', vuelta: '2027-03-05' }],
    ['paradas', {}],
    ['salida', { valor: '   ' }],
    ['salida', { valor: 'x'.repeat(201) }],
  ];
  for (const [id, datos] of malas) assert.equal((await enviar(`${viaje}/${id}`, datos, cookie)).status, 400, id);
});

test('nadie ve ni cambia los viajes de otra persona', async (t) => {
  const { ver, enviar, entrar } = await arrancar(t);
  const ana = (await entrar('ana', 'clave-de-ana')).cookie;
  await enviar('/cuentas', { usuario: 'Luis', clave: 'clave-de-luis' }, ana);
  const luis = (await entrar('luis', 'clave-de-luis')).cookie;
  const viaje = (await enviar('/viajes/nuevo/quien', { valor: 'Solo' }, luis)).headers.get('location');

  assert.equal((await ver(viaje, ana)).status, 404);
  assert.equal((await enviar(`${viaje}/quien`, { valor: 'En pareja' }, ana)).status, 404);
  assert.match(await (await ver('/', ana)).text(), /Aún no tienes viajes/);
  assert.match(await (await ver(`${viaje}/medio`, luis)).text(), /¿Cómo te vas a mover\?/);
});
