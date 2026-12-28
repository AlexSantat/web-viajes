import { abrirAlmacen } from './almacen.js';
import { crearCuentas } from './cuentas.js';
import { crearServidor } from './servidor.js';

const almacen = abrirAlmacen(process.env.CARPETA_DATOS ?? 'datos');

// La primera cuenta sale de las variables del stack; las demás se crean desde la web.
const cuentas = crearCuentas(almacen.db);
if (!cuentas.hayAlguna()) {
  const { ADMIN_USUARIO, ADMIN_CLAVE } = process.env;
  if (!ADMIN_USUARIO || !ADMIN_CLAVE) {
    throw new Error('Aún no hay cuentas: indica ADMIN_USUARIO y ADMIN_CLAVE para crear la primera.');
  }
  await cuentas.crear(ADMIN_USUARIO, ADMIN_CLAVE, { admin: true });
  console.log('Creada la primera cuenta');
}

const servidor = crearServidor(almacen);
const puerto = Number(process.env.PORT ?? 3000);

servidor.listen(puerto, () => console.log(`Web de viajes en el puerto ${puerto}`));

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => {
    servidor.close(() => almacen.cerrar());
    servidor.closeAllConnections();
  });
}
