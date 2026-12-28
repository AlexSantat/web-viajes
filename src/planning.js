import { mostrar, siguiente, titulo, visibles } from './preguntas.js';

export class PlanningNoValido extends Error {}

const MODOS = { andando: 'walking', coche: 'driving', bici: 'bicycling', transporte: 'transit' };
const MOMENTOS = ['Desayuno', 'Mañana', 'Comida', 'Café', 'Tarde', 'Cena', 'Noche'];

const FORMATO = `{
  "titulo": "Tres días en Granada",
  "resumen": "Una o dos frases sobre el viaje y lo que has decidido tú.",
  "dias": [
    {
      "titulo": "Día 1. Llegada y Albaicín",
      "modo": "andando",
      "momentos": [
        {
          "cuando": "Tarde",
          "texto": "Qué se hace y por qué, en una o dos frases.",
          "sitios": [{ "nombre": "Mirador de San Nicolás", "lugar": "Granada, España" }]
        }
      ]
    }
  ],
  "consejos": ["Reserva la Alhambra con antelación."]
}`;

// Lo que se le pide a la IA. Solo lleva las respuestas que tocan en la rama elegida.
export function pedir(respuestas, { hoy = new Date(), busca = false } = {}) {
  if (siguiente(respuestas)) throw new Error('Faltan preguntas por contestar');
  const contestado = visibles(respuestas)
    .map((q) => `- ${titulo(q, respuestas)} ${mostrar(q, respuestas[q.id])}`)
    .join('\n');
  return `Prepara el planning de un viaje, en español de España, para la persona que ha contestado a estas preguntas. Hoy es ${hoy.toLocaleDateString('es', { dateStyle: 'full' })}.

${contestado}

Cómo hacerlo:
- Respeta todas las respuestas. Donde dejan la elección en tus manos, decide tú y dilo en el resumen.
- Un elemento de "dias" por cada día del viaje, contando la ida y la vuelta. Si el viaje dura más de 10 días, agrupa días seguidos en la misma zona ("Días 3 a 5") hasta un máximo de 10 elementos. Si no hay fechas, propón una duración razonable.
- Cuenta con el tiempo real de los trayectos, desde el punto de salida y hasta volver a él.
- Ordena los momentos según ocurren. "cuando" solo puede ser: ${MOMENTOS.join(', ')}.
- Cada día lleva normalmente Mañana y Tarde, y Noche si hay algo que hacer.
- Los momentos Desayuno, Comida, Café y Cena se añaden solo si han pedido sitios para eso, con un local concreto que quede de camino y encaje con el presupuesto. Si no los han pedido, no recomiendes locales.
- Agrupa por cercanía los sitios de un mismo día. Entre 2 y 7 por día; un día de solo viaje puede tener menos.
- "nombre" es el nombre del sitio tal como aparece en Google Maps; "lugar" es el municipio y el país. Pon solo sitios que existan de verdad: ante la duda, elige uno conocido.
- "modo" es cómo se va entre los sitios de ese día: ${Object.keys(MODOS).join(', ')}. No uses "coche" si no viajan en coche.
- No inventes precios, horarios ni cartelera. Si algo hay que reservarlo o confirmarlo, dilo en "consejos" (entre 2 y 5).${
    busca ? '\n- Busca en la web para comprobar que los locales y las atracciones principales siguen abiertos, y si hay cierres u obras en esas fechas. Con unas pocas búsquedas basta, y sin poner en ellas datos de la persona.' : ''
  }

Responde solo con un objeto JSON con esta forma, sin nada antes ni después:
${FORMATO}`;
}

const texto = (valor, maximo) => (typeof valor === 'string' ? valor.trim().slice(0, maximo) : '');
const lista = (valor, maximo) => (Array.isArray(valor) ? valor.slice(0, maximo) : []);

// La respuesta de la IA no es de fiar: se queda solo con lo que se sabe mostrar.
export function validar(datos) {
  const dias = lista(datos?.dias, 31)
    .map((d) => ({
      titulo: texto(d?.titulo, 120),
      modo: Object.hasOwn(MODOS, d?.modo) ? d.modo : 'andando',
      momentos: lista(d?.momentos, 12)
        .map((m) => ({
          cuando: MOMENTOS.includes(m?.cuando) ? m.cuando : '',
          texto: texto(m?.texto, 600),
          sitios: lista(m?.sitios, 8)
            .map((s) => ({ nombre: texto(s?.nombre, 120), lugar: texto(s?.lugar, 120) }))
            .filter((s) => s.nombre),
        }))
        .filter((m) => m.texto || m.sitios.length),
    }))
    .filter((d) => d.momentos.length);
  if (!dias.length) throw new PlanningNoValido('El planning ha llegado vacío');
  return {
    titulo: texto(datos.titulo, 120) || 'Tu viaje',
    resumen: texto(datos.resumen, 800),
    dias: dias.map((d, i) => ({ ...d, titulo: d.titulo || `Día ${i + 1}` })),
    consejos: lista(datos.consejos, 8).map((c) => texto(c, 400)).filter(Boolean),
  };
}

const enMapa = (s) => (s.lugar ? `${s.nombre}, ${s.lugar}` : s.nombre);

export const mapa = (sitio) => `https://www.google.com/maps/search/?${new URLSearchParams({ api: 1, query: enMapa(sitio) })}`;

// Google Maps admite 5 puntos por ruta en el navegador del móvil, y en transporte público solo ida y destino.
// Si un día tiene más, se parte en tramos: cada uno empieza donde acaba el anterior.
export function rutas({ modo, momentos }) {
  const puntos = momentos.flatMap((m) => m.sitios).filter((s, i, todos) => i === 0 || enMapa(s) !== enMapa(todos[i - 1]));
  const maximo = modo === 'transporte' ? 2 : 5;
  const tramos = [];
  for (let i = 0; i < puntos.length - 1; i += maximo - 1) tramos.push(puntos.slice(i, i + maximo));
  return tramos.map((t) => {
    const datos = { api: 1, origin: enMapa(t[0]), destination: enMapa(t.at(-1)), travelmode: MODOS[modo] };
    if (t.length > 2) datos.waypoints = t.slice(1, -1).map(enMapa).join('|');
    return { desde: t[0].nombre, hasta: t.at(-1).nombre, url: `https://www.google.com/maps/dir/?${new URLSearchParams(datos)}` };
  });
}
