import { accessSync, constants, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const ESQUEMA = `
  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY,
    nombre TEXT NOT NULL,
    entrada TEXT NOT NULL UNIQUE,
    clave TEXT NOT NULL,
    admin INTEGER NOT NULL DEFAULT 0
  ) STRICT;
  CREATE TABLE IF NOT EXISTS accesos (
    huella TEXT PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    caduca INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS viajes (
    id INTEGER PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    respuestas TEXT NOT NULL
  ) STRICT;
`;

// Todo lo que hay que conservar vive en una sola carpeta:
// la base de datos (viajes.db) y los archivos (archivos/).
export function abrirAlmacen(carpeta) {
  const archivos = join(carpeta, 'archivos');
  mkdirSync(archivos, { recursive: true });

  const db = new DatabaseSync(join(carpeta, 'viajes.db'));
  db.exec('PRAGMA journal_mode = WAL');
  db.exec(ESQUEMA);

  return {
    db,
    archivos,
    comprobar() {
      db.prepare('SELECT count(*) FROM usuarios').get();
      accessSync(archivos, constants.W_OK);
    },
    cerrar() {
      db.close();
    },
  };
}
