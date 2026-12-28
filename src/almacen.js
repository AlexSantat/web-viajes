import { accessSync, constants, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// Todo lo que hay que conservar vive en una sola carpeta:
// la base de datos (viajes.db) y los archivos (archivos/).
export function abrirAlmacen(carpeta) {
  const archivos = join(carpeta, 'archivos');
  mkdirSync(archivos, { recursive: true });

  const db = new DatabaseSync(join(carpeta, 'viajes.db'));
  db.exec('PRAGMA journal_mode = WAL');

  return {
    db,
    archivos,
    comprobar() {
      db.prepare('SELECT count(*) FROM sqlite_schema').get();
      accessSync(archivos, constants.W_OK);
    },
    cerrar() {
      db.close();
    },
  };
}
