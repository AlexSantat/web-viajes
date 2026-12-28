import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { abrirAlmacen } from '../src/almacen.js';
import { crearServidor } from '../src/servidor.js';

test('responde y detecta cuando los datos no están disponibles', async (t) => {
  const carpeta = mkdtempSync(join(tmpdir(), 'viajes-'));
  const almacen = abrirAlmacen(carpeta);
  const servidor = crearServidor(almacen).listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  t.after(() => {
    servidor.close();
    rmSync(carpeta, { recursive: true });
  });
  const base = `http://127.0.0.1:${servidor.address().port}`;

  assert.equal((await fetch(base)).status, 200);
  assert.equal((await fetch(`${base}/salud`)).status, 200);
  assert.equal((await fetch(`${base}/no-existe`)).status, 404);
  assert.equal((await fetch(base, { method: 'POST' })).status, 405);

  almacen.cerrar();
  assert.equal((await fetch(`${base}/salud`)).status, 503);
});
