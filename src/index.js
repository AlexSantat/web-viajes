import { abrirAlmacen } from './almacen.js';
import { crearServidor } from './servidor.js';

const almacen = abrirAlmacen(process.env.CARPETA_DATOS ?? 'datos');
const servidor = crearServidor(almacen);
const puerto = Number(process.env.PORT ?? 3000);

servidor.listen(puerto, () => console.log(`Web de viajes en el puerto ${puerto}`));

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => {
    servidor.close(() => almacen.cerrar());
    servidor.closeAllConnections();
  });
}
