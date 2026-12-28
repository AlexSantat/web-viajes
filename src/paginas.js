import { mostrar, nombrar, siguiente, titulo, visibles } from './preguntas.js';

const escapar = (texto) =>
  String(texto).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const aviso = (texto) => (texto ? `<p class="aviso" role="alert">${escapar(texto)}</p>` : '');

function pagina(nombre, contenido, usuario, { avance = 0, inicio = false } = {}) {
  const menu = usuario
    ? `<nav>
        ${inicio ? '' : '<a class="enlace" href="/">Mis viajes</a>'}
        ${usuario.admin ? '<a class="enlace" href="/cuentas">Cuentas</a>' : ''}
        <form method="post" action="/salir"><button class="enlace">Cerrar sesión</button></form>
      </nav>`
    : '';
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>${escapar(nombre)}</title>
  <link rel="icon" href="/publico/coche.svg">
  <link rel="stylesheet" href="/publico/estilo.css">
</head>
<body>
  <header><a href="/">Viajes${usuario ? ` de ${escapar(usuario.nombre)}` : ''}</a>${menu}</header>
  <main><div class="cartel">${contenido}</div></main>
  <div class="carretera" data-avance="${Math.round(avance * 20)}"><img src="/publico/coche.svg" alt=""></div>
</body>
</html>`;
}

export const entrada = ({ nombre = '', error } = {}) =>
  pagina(
    'Entrar en Viajes',
    `<h1>Entra y verás tus viajes</h1>
    ${aviso(error)}
    <form method="post" action="/entrar">
      <div class="campos">
        <label>Usuario<input name="usuario" value="${escapar(nombre)}" autocomplete="username" autocapitalize="none" required></label>
        <label>Contraseña<input name="clave" type="password" autocomplete="current-password" required></label>
      </div>
      <button>Iniciar sesión</button>
    </form>`,
  );

export const viajes = (usuario, lista) =>
  pagina(
    'Mis viajes',
    `<h1>¿A dónde vamos?</h1>
    <a class="boton" href="/viajes/nuevo">Planear un viaje</a>
    ${lista.length ? '' : '<p>Aún no tienes viajes.</p>'}
    <ul class="lista">${lista
      .map((v) => {
        const falta = siguiente(v.respuestas);
        return `<li class="fila">
          <div><strong>${escapar(nombrar(v.respuestas))}</strong>${falta ? 'A medias' : 'Preguntas contestadas'}</div>
          <a class="enlace" href="/viajes/${v.id}">${falta ? 'Seguir' : 'Ver'}</a>
        </li>`;
      })
      .join('')}</ul>`,
    usuario,
    { inicio: true },
  );

const FLECHA =
  '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M3 11h14M11 4l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3"/></svg>';

function controles(q, r, texto) {
  const v = r[q.id];
  const campo = (nombre, tipo, etiqueta, valor, resto = '') =>
    `<label>${etiqueta}<input name="${nombre}" type="${tipo}" value="${escapar(valor ?? '')}" ${resto} required></label>`;
  switch (q.tipo) {
    case 'una':
      return `<div class="opciones">${q.op
        .map((o) => `<button class="opcion${v === o ? ' elegida' : ''}" name="valor" value="${escapar(o)}">${escapar(o)}${FLECHA}</button>`)
        .join('')}</div>`;
    case 'varias':
      return `<div class="opciones">${q.op
        .map((o) => `<label class="opcion"><input type="checkbox" name="valor" value="${escapar(o)}"${Array.isArray(v) && v.includes(o) ? ' checked' : ''}>${escapar(o)}</label>`)
        .join('')}</div>`;
    case 'personas':
      return `<div class="campos">
        ${campo('adultos', 'number', 'Adultos', v?.adultos ?? 2, 'min="1" max="30" inputmode="numeric"')}
        ${campo('ninos', 'number', 'Niños', v?.ninos ?? 0, 'min="0" max="30" inputmode="numeric"')}
      </div>`;
    case 'fechas':
      return `<div class="campos">${campo('ida', 'date', 'Salida', v?.ida)}${campo('vuelta', 'date', 'Vuelta', v?.vuelta)}</div>`;
    default:
      return `<input name="valor" value="${escapar(typeof v === 'string' ? v : '')}" placeholder="${escapar(q.ejemplo ?? '')}" aria-label="${escapar(texto)}" maxlength="200" autocomplete="off" required>`;
  }
}

export function pregunta(usuario, viaje, q, error) {
  const r = viaje.respuestas;
  const lista = visibles(r);
  const n = lista.indexOf(q);
  const texto = titulo(q, r);
  const base = `/viajes/${viaje.id ?? 'nuevo'}`;
  return pagina(
    texto,
    `<div class="fila"><span>${q.parte}</span><span>Pregunta ${n + 1}</span></div>
    <h1>${escapar(texto)}</h1>
    ${q.ayuda ? `<p>${escapar(q.ayuda)}</p>` : ''}
    ${aviso(error)}
    <form method="post" action="${base}/${q.id}">
      ${controles(q, r, texto)}
      <div class="acciones">
        ${q.tipo === 'una' ? '' : '<button>Seguir</button>'}
        ${q.alt ? `<button class="enlace" name="alt" value="1" formnovalidate>${escapar(q.alt)}</button>` : ''}
        ${n > 0 ? `<a class="enlace" href="${base}/${lista[n - 1].id}">Volver a la anterior</a>` : ''}
      </div>
    </form>`,
    usuario,
    { avance: n / lista.length },
  );
}

export const resumen = (usuario, { id, respuestas: r }) =>
  pagina(
    nombrar(r),
    `<h1>${escapar(nombrar(r))}</h1>
    <p>Ya están todas las preguntas. El planning con sus mapas todavía no se puede crear.</p>
    <ul class="lista">${visibles(r)
      .map(
        (q) => `<li class="fila">
          <div>${escapar(titulo(q, r))}<strong>${escapar(mostrar(q, r[q.id]))}</strong></div>
          <a class="enlace" href="/viajes/${id}/${q.id}" aria-label="Cambiar: ${escapar(titulo(q, r))}">Cambiar</a>
        </li>`,
      )
      .join('')}</ul>`,
    usuario,
    { avance: 1 },
  );

const campoClave = (texto) =>
  `<label>${texto}<input name="clave" type="password" autocomplete="new-password" minlength="8" maxlength="200" required></label>`;

export const cuentas = (usuario, lista, { error, hecho } = {}) =>
  pagina(
    'Cuentas',
    `<h1>Cuentas de la familia</h1>
    ${aviso(error ?? hecho)}
    <ul class="lista">${lista
      .map(
        (c) => `<li><details>
        <summary>${escapar(c.nombre)}${c.admin ? ' (administra las cuentas)' : ''}<span>Cambiar contraseña</span></summary>
        <form method="post" action="/cuentas/clave">
          <input type="hidden" name="id" value="${c.id}">
          <div class="campos">${campoClave(`Contraseña nueva para ${escapar(c.nombre)}`)}</div>
          <button>Guardar</button>
        </form>
      </details></li>`,
      )
      .join('')}</ul>
    <h2>Añadir a alguien</h2>
    <form method="post" action="/cuentas">
      <div class="campos">
        <label>Usuario<input name="usuario" autocomplete="off" autocapitalize="none" maxlength="30" required></label>
        ${campoClave('Contraseña')}
      </div>
      <button>Crear cuenta</button>
    </form>`,
    usuario,
  );
