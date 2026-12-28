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
  assert.match(await (await ver('/', cookie)).text(), /Sesión de ana/);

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
  const { id } = almacen.db.prepare("SELECT id FROM usuarios WHERE nombre = 'luis'").get();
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
