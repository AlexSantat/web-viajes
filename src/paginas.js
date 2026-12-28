const escapar = (texto) =>
  String(texto).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const aviso = (texto) => (texto ? `<p class="aviso" role="alert">${escapar(texto)}</p>` : '');

function pagina(titulo, contenido, usuario) {
  const menu = usuario
    ? `<nav>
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
  <title>${escapar(titulo)}</title>
  <link rel="icon" href="/publico/coche.svg">
  <link rel="stylesheet" href="/publico/estilo.css">
</head>
<body>
  <header><a href="/">Viajes</a>${menu}</header>
  <main><div class="cartel">${contenido}</div></main>
  <div class="carretera"><img src="/publico/coche.svg" alt=""></div>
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

export const viajes = (usuario) =>
  pagina(
    'Mis viajes',
    `<p>Sesión de ${escapar(usuario.nombre)}</p>
    <h1>¿A dónde vamos?</h1>
    <p>Aún no tienes viajes. Pronto podrás crearlos aquí.</p>`,
    usuario,
  );

const campoClave = (texto) =>
  `<label>${texto}<input name="clave" type="password" autocomplete="new-password" minlength="8" maxlength="200" required></label>`;

export const cuentas = (usuario, lista, { error, hecho } = {}) =>
  pagina(
    'Cuentas',
    `<h1>Cuentas de la familia</h1>
    ${aviso(error ?? hecho)}
    <ul class="cuentas">${lista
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
