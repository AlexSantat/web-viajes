// Las preguntas, en orden. `si` decide si toca hacerla según lo ya contestado;
// `solo` es el texto cuando la persona viaja sola y `alt`, la respuesta para saltársela.
export const PREGUNTAS = [
  { id: 'quien', parte: 'El grupo', t: '¿Con quién vas?', tipo: 'una', op: ['Solo', 'En pareja', 'Con amigos', 'En familia'] },
  { id: 'cuantos', parte: 'El grupo', t: '¿Cuántos sois?', tipo: 'personas', si: (r) => ['Con amigos', 'En familia'].includes(r.quien) },
  { id: 'medio', parte: 'El grupo', t: '¿Cómo os vais a mover?', solo: '¿Cómo te vas a mover?', tipo: 'una', op: ['En coche', 'En transporte público', 'En avión', 'Combinando varios'] },
  { id: 'busca', parte: 'El destino', t: '¿Qué buscas en este viaje?', tipo: 'una', op: ['Visitar una ciudad', 'Ver un sitio concreto', 'Hacer una actividad'] },
  { id: 'ciudad', parte: 'El destino', t: '¿Qué ciudad?', tipo: 'texto', ejemplo: 'Por ejemplo, Granada', alt: 'Proponme alguna', si: (r) => r.busca === 'Visitar una ciudad' },
  { id: 'gustos', parte: 'El destino', t: '¿Qué te interesa de la ciudad?', ayuda: 'Puedes elegir varias.', tipo: 'varias', op: ['Cultura', 'Comida', 'Compras', 'Salir de noche', 'Naturaleza'], si: (r) => r.busca === 'Visitar una ciudad' },
  { id: 'alrededor', parte: 'El destino', t: '¿Salimos de la ciudad?', tipo: 'una', op: ['Solo la ciudad', 'También excursiones'], si: (r) => r.busca === 'Visitar una ciudad' },
  { id: 'sitio', parte: 'El destino', t: '¿Qué sitio quieres ver?', tipo: 'texto', ejemplo: 'Por ejemplo, los Lagos de Covadonga', si: (r) => r.busca === 'Ver un sitio concreto' },
  { id: 'papel', parte: 'El destino', t: '¿Qué peso tiene en el viaje?', tipo: 'una', op: ['Es el motivo del viaje', 'Es una parada más'], si: (r) => r.busca === 'Ver un sitio concreto' },
  { id: 'cerca', parte: 'El destino', t: '¿Qué más quieres ver cerca?', ayuda: 'Puedes elegir varias.', tipo: 'varias', op: ['Pueblos', 'Naturaleza', 'Museos', 'Playas', 'Restaurantes'], si: (r) => r.busca === 'Ver un sitio concreto' },
  { id: 'actividad', parte: 'El destino', t: '¿Qué actividad?', tipo: 'una', op: ['Senderismo', 'Esquí', 'Playa', 'Entretenimiento', 'Otra'], si: (r) => r.busca === 'Hacer una actividad' },
  { id: 'plan', parte: 'El destino', t: '¿Qué plan te apetece?', tipo: 'una', op: ['Cine', 'Teatro', 'Un concierto', 'Otro espectáculo'], si: (r) => r.busca === 'Hacer una actividad' && r.actividad === 'Entretenimiento' },
  { id: 'nivel', parte: 'El destino', t: '¿Qué nivel tenéis?', solo: '¿Qué nivel tienes?', tipo: 'una', op: ['Primera vez', 'Algo de práctica', 'Mucha experiencia'], si: (r) => r.busca === 'Hacer una actividad' && !['Playa', 'Entretenimiento'].includes(r.actividad) },
  { id: 'donde', parte: 'El destino', t: '¿Ya sabes dónde?', tipo: 'texto', ejemplo: 'Escribe el sitio', alt: 'Búscalo tú', si: (r) => r.busca === 'Hacer una actividad' },
  { id: 'material', parte: 'El destino', t: '¿Lleváis el material?', solo: '¿Llevas el material?', tipo: 'una', op: ['Sí, todo', 'Una parte', 'No, hay que alquilarlo'], si: (r) => r.busca === 'Hacer una actividad' && !['Playa', 'Entretenimiento'].includes(r.actividad) },
  { id: 'salida', parte: 'Los detalles', t: '¿Desde dónde sales?', tipo: 'texto', ejemplo: 'Tu ciudad o pueblo' },
  { id: 'fechas', parte: 'Los detalles', t: '¿Qué días?', tipo: 'fechas', alt: 'Aún no lo sé' },
  { id: 'dinero', parte: 'Los detalles', t: '¿Qué presupuesto llevas?', tipo: 'una', op: ['Ajustado', 'Normal', 'Me doy un capricho'] },
  { id: 'dormir', parte: 'Los detalles', t: '¿Dónde prefieres dormir?', tipo: 'una', op: ['Hotel', 'Apartamento', 'Casa rural', 'Camping'] },
  { id: 'paradas', parte: 'Los detalles', t: '¿Te busco sitios para parar?', ayuda: 'Los encajo en cada día. Puedes elegir varios.', tipo: 'varias', op: ['Desayunar', 'Comer', 'Tomar café', 'Cenar'], alt: 'No hace falta' },
  { id: 'ritmo', parte: 'Los detalles', t: '¿A qué ritmo?', tipo: 'una', op: ['Tranquilo', 'Intenso'] },
  { id: 'extra', parte: 'Los detalles', t: '¿Algo imprescindible, o que haya que evitar?', tipo: 'texto', ejemplo: 'Por ejemplo, nada de madrugar', alt: 'Nada en especial' },
];

export class RespuestaNoValida extends Error {}

export const visibles = (r) => PREGUNTAS.filter((q) => !q.si || q.si(r));
export const siguiente = (r) => visibles(r).find((q) => r[q.id] === undefined);
export const titulo = (q, r) => (r.quien === 'Solo' && q.solo) || q.t;

const esFecha = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d).toJSON()?.startsWith(d) === true;

// Convierte lo que llega del formulario en la respuesta que se guarda.
export function interpretar(q, datos) {
  const no = (mensaje) => {
    throw new RespuestaNoValida(mensaje);
  };
  if (q.alt && datos.has('alt')) return { alt: true };
  const valor = (datos.get('valor') ?? '').trim();

  if (q.tipo === 'una') return q.op.includes(valor) ? valor : no('Elige una de las opciones.');
  if (q.tipo === 'varias') {
    const elegidas = datos.getAll('valor');
    const validas = q.op.filter((o) => elegidas.includes(o));
    return validas.length ? validas : no('Elige al menos una opción.');
  }
  if (q.tipo === 'texto') {
    if (!valor) no('Escribe una respuesta.');
    return valor.length <= 200 ? valor : no('Es demasiado largo: 200 caracteres como mucho.');
  }
  if (q.tipo === 'personas') {
    const [adultos, ninos] = ['adultos', 'ninos'].map((k) => (/^\d{1,2}$/.test(datos.get(k)) ? Number(datos.get(k)) : NaN));
    return adultos >= 1 && adultos <= 30 && ninos >= 0 && ninos <= 30 ? { adultos, ninos } : no('Indica cuántos sois, con al menos un adulto.');
  }
  const [ida, vuelta] = ['ida', 'vuelta'].map((k) => datos.get(k) ?? '');
  if (!esFecha(ida) || !esFecha(vuelta)) no('Indica los dos días.');
  return vuelta >= ida ? { ida, vuelta } : no('La vuelta no puede ser antes que la ida.');
}

const fechas = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const contar = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

export function mostrar(q, v) {
  if (v.alt) return q.alt;
  if (q.tipo === 'varias') return v.join(', ');
  if (q.tipo === 'personas') return contar(v.adultos, 'adulto', 'adultos') + (v.ninos ? ` y ${contar(v.ninos, 'niño', 'niños')}` : '');
  if (q.tipo === 'fechas') return fechas.formatRange(new Date(v.ida), new Date(v.vuelta));
  return v;
}

export function nombrar(r) {
  const tocan = Object.fromEntries(visibles(r).map((q) => [q.id, r[q.id]]));
  if (typeof tocan.ciudad === 'string') return `Viaje a ${tocan.ciudad}`;
  return tocan.sitio ?? tocan.plan ?? (tocan.actividad === 'Otra' ? undefined : tocan.actividad) ?? 'Viaje nuevo';
}
