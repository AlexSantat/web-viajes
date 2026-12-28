// Frena a quien prueba contraseñas: tras varios fallos seguidos hay que esperar.
export function crearLimite({ maximo = 10, ventana = 15 * 60 * 1000 } = {}) {
  const fallos = new Map();
  return {
    // Cuenta el intento antes de comprobarlo, para que no se cuelen varios a la vez.
    intentar(quien) {
      const ahora = Date.now();
      for (const [clave, f] of fallos) if (f.hasta <= ahora) fallos.delete(clave);
      const f = fallos.get(quien) ?? { veces: 0, hasta: ahora + ventana };
      if (f.veces >= maximo) return false;
      f.veces += 1;
      fallos.set(quien, f);
      return true;
    },
    perdonar: (quien) => fallos.delete(quien),
  };
}
