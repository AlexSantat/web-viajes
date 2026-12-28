# Web de viajes

Web familiar para planificar viajes. Cada persona entra con su cuenta, crea viajes contestando preguntas y ve solo los suyos. Crear el planning a partir de las respuestas llegará después.

Las preguntas y sus ramas están en `src/preguntas.js`.

## Desplegar con Portainer

Al fusionar en `main`, GitHub construye la imagen y la publica en `ghcr.io/alexsantat/web-viajes`. Portainer solo tiene que descargarla.

1. En **Networks**, busca la red a la que está conectado el contenedor de Nginx Proxy Manager. Tiene que ser una red propia, no `bridge`.
2. En **Stacks > Add stack**, llama al stack `web-viajes` y pega el contenido de `compose.yaml` en el editor web.
3. En **Environment variables**, añade:
   - `RED_PROXY`: el nombre de esa red.
   - `ADMIN_USUARIO` y `ADMIN_CLAVE`: tu usuario y tu contraseña (mínimo 8 caracteres). Con ellos se crea la primera cuenta, la que administra las demás. Cuando ya hayas entrado, puedes borrar `ADMIN_CLAVE`.
4. Pulsa **Deploy the stack**. El contenedor debe acabar en estado `healthy`.
5. En Nginx Proxy Manager, añade un *Proxy Host* con tu subdominio, esquema `http`, destino `web-viajes` y puerto `3000`. El certificado HTTPS se pide en la pestaña *SSL*.

Para actualizar, vuelve a desplegar el stack con la opción de descargar de nuevo la imagen.

Las claves van en **Environment variables** del stack, nunca en este repositorio.

## Cuentas

Nadie puede registrarse por su cuenta. Entra con la primera cuenta, abre **Cuentas** y crea una para cada persona. Ahí también se cambian las contraseñas, y al cambiarla se cierran las sesiones abiertas de esa persona.

Tras 10 intentos fallidos desde una misma dirección hay que esperar 15 minutos.

## Datos

Todo lo que hay que conservar está en el volumen `web-viajes-datos`: `viajes.db` y `archivos/`. Sobrevive a las actualizaciones, pero se pierde si borras el volumen. Todavía no hay copia de seguridad automática.

## Desarrollo

Con Node 26, `ADMIN_USUARIO=ana ADMIN_CLAVE=una-clave-larga npm start` arranca la web en el puerto 3000 y `npm test` pasa las pruebas.
