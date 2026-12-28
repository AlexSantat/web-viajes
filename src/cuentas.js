import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derivar = promisify(scrypt);
const COSTE = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 2 ** 20 };
const DIAS = 30;
export const DURACION = DIAS * 24 * 60 * 60;

export class ErrorDeCuenta extends Error {}

async function cifrar(clave) {
  const sal = randomBytes(16);
  const hash = await derivar(clave, sal, 32, COSTE);
  return `${sal.toString('base64')}:${hash.toString('base64')}`;
}

async function coincide(clave, guardada) {
  const [sal, hash] = guardada.split(':').map((x) => Buffer.from(x, 'base64'));
  return timingSafeEqual(await derivar(clave, sal, 32, COSTE), hash);
}

const huella = (testigo) => createHash('sha256').update(testigo).digest('hex');
// Con lo que se entra: da igual escribirlo en mayúsculas o minúsculas.
const normalizar = (nombre) => nombre.normalize('NFC').trim().toLowerCase();

function validarClave(clave) {
  if (clave.length < 8) throw new ErrorDeCuenta('La contraseña debe tener al menos 8 caracteres.');
  if (clave.length > 200) throw new ErrorDeCuenta('La contraseña es demasiado larga.');
}

export function crearCuentas(db) {
  const porNombre = db.prepare('SELECT * FROM usuarios WHERE entrada = ?');
  const senuelo = cifrar(randomBytes(16).toString('hex'));

  return {
    hayAlguna: () => db.prepare('SELECT 1 FROM usuarios LIMIT 1').get() !== undefined,
    listar: () => db.prepare('SELECT id, nombre, admin FROM usuarios ORDER BY entrada').all(),

    async crear(nombre, clave, { admin = false } = {}) {
      const limpio = nombre.normalize('NFC').trim();
      if (!/^[\p{L}\p{N}._-]{2,30}$/u.test(limpio)) {
        throw new ErrorDeCuenta('El usuario debe tener entre 2 y 30 letras o números, sin espacios.');
      }
      validarClave(clave);
      const cifrada = await cifrar(clave);
      const { changes } = db
        .prepare('INSERT INTO usuarios (nombre, entrada, clave, admin) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING')
        .run(limpio, normalizar(limpio), cifrada, admin ? 1 : 0);
      if (!changes) throw new ErrorDeCuenta(`Ya existe el usuario ${limpio}.`);
      return limpio;
    },

    // Cambiar la contraseña cierra las sesiones abiertas de esa persona.
    async cambiarClave(id, clave) {
      validarClave(clave);
      const cifrada = await cifrar(clave);
      const { changes } = db.prepare('UPDATE usuarios SET clave = ? WHERE id = ?').run(cifrada, id);
      if (!changes) throw new ErrorDeCuenta('Esa cuenta ya no existe.');
      db.prepare('DELETE FROM accesos WHERE usuario_id = ?').run(id);
    },

    async entrar(nombre, clave) {
      const usuario = porNombre.get(normalizar(nombre));
      // Si el usuario no existe se hace el mismo trabajo, para no revelarlo por el tiempo.
      const ok = await coincide(clave, usuario?.clave ?? (await senuelo));
      if (!usuario || !ok) return null;
      const testigo = randomBytes(32).toString('base64url');
      db.prepare('DELETE FROM accesos WHERE caduca < ?').run(Date.now());
      db.prepare('INSERT INTO accesos VALUES (?, ?, ?)').run(huella(testigo), usuario.id, Date.now() + DURACION * 1000);
      return testigo;
    },

    quien(testigo) {
      return db
        .prepare(
          `SELECT u.id, u.nombre, u.admin FROM accesos a JOIN usuarios u ON u.id = a.usuario_id
           WHERE a.huella = ? AND a.caduca > ?`,
        )
        .get(huella(testigo), Date.now());
    },

    salir(testigo) {
      db.prepare('DELETE FROM accesos WHERE huella = ?').run(huella(testigo));
    },
  };
}
