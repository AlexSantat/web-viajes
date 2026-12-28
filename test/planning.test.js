import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mapa, pedir, PlanningNoValido, rutas, validar } from '../src/planning.js';

const respuestas = {
  quien: 'Solo', medio: 'En coche', busca: 'Hacer una actividad', ciudad: 'Oviedo', actividad: 'Playa', donde: { alt: true },
  salida: 'Madrid', fechas: { ida: '2027-07-05', vuelta: '2027-07-07' }, dinero: 'Normal', dormir: 'Hotel',
  paradas: ['Comer', 'Cenar'], ritmo: 'Tranquilo', extra: { alt: true },
};
const dia = (n, modo = 'andando') => ({ modo, momentos: [{ sitios: Array.from({ length: n }, (_, i) => ({ nombre: `S${i}`, lugar: 'León, España' })) }] });

test('pide el planning con las respuestas de la rama elegida', () => {
  const texto = pedir(respuestas, { hoy: new Date('2026-12-28T12:00:00Z') });
  assert.match(texto, /28 de diciembre de 2026/);
  assert.match(texto, /¿Cómo te vas a mover\? En coche/);
  assert.match(texto, /¿Ya sabes dónde\? Búscalo tú/);
  assert.match(texto, /Comer, Cenar/);
  assert.doesNotMatch(texto, /Oviedo|Busca en la web/);
  assert.match(pedir(respuestas, { busca: true }), /Busca en la web/);
  assert.throws(() => pedir({ quien: 'Solo' }));
});

test('limpia lo que llega de la IA y rechaza lo vacío', () => {
  const p = validar({
    titulo: 7,
    dias: [
      { modo: 'cohete', momentos: [{ cuando: 'Siesta', texto: ' a ', sitios: [{ nombre: 'X', url: 'javascript:1' }, {}, null] }, {}] },
      { titulo: 'sin nada', momentos: [] },
      null,
    ],
    consejos: ['uno', 3],
  });
  assert.deepEqual(p, {
    titulo: 'Tu viaje', resumen: '', consejos: ['uno'],
    dias: [{ titulo: 'Día 1', modo: 'andando', momentos: [{ cuando: '', texto: 'a', sitios: [{ nombre: 'X', lugar: '' }] }] }],
  });
  for (const malo of [null, 'hola', {}, { dias: 'x' }, { dias: [{}] }]) assert.throws(() => validar(malo), PlanningNoValido);
});

test('las rutas unen los puntos del día sin pasar del límite de Google Maps', () => {
  const puntos = (r) => new URL(r.url).searchParams.get('waypoints')?.split('|').length ?? 0;
  assert.deepEqual([0, 1, 2, 5].map((n) => rutas(dia(n)).map(puntos)), [[], [], [0], [3]]);
  const siete = rutas(dia(7));
  assert.deepEqual(siete.map((r) => [r.desde, r.hasta, puntos(r)]), [['S0', 'S4', 3], ['S4', 'S6', 1]]);
  assert.deepEqual(rutas(dia(3, 'transporte')).map(puntos), [0, 0]);
  assert.equal(new URL(rutas(dia(2, 'coche'))[0].url).searchParams.get('travelmode'), 'driving');
  assert.equal(new URL(mapa({ nombre: 'Bar & Más', lugar: 'León' })).searchParams.get('query'), 'Bar & Más, León');
});
