# Web de viajes

Web familiar para planificar viajes. De momento es solo la base: una página de inicio, una base de datos SQLite vacía y una carpeta para archivos. **Todavía no tiene control de acceso**, así que no debe guardar nada privado.

## Desplegar con Portainer

Al fusionar en `main`, GitHub construye la imagen y la publica en `ghcr.io/alexsantat/web-viajes`. Portainer solo tiene que descargarla.

1. En **Networks**, busca la red a la que está conectado el contenedor de Nginx Proxy Manager. Tiene que ser una red propia, no `bridge`.
2. En **Stacks > Add stack**, llama al stack `web-viajes` y pega el contenido de `compose.yaml` en el editor web.
3. En **Environment variables**, añade `RED_PROXY` con el nombre de esa red.
4. Pulsa **Deploy the stack**. El contenedor debe acabar en estado `healthy`.
5. En Nginx Proxy Manager, añade un *Proxy Host* con tu subdominio, esquema `http`, destino `web-viajes` y puerto `3000`. El certificado HTTPS se pide en la pestaña *SSL*.

Para actualizar, vuelve a desplegar el stack con la opción de descargar de nuevo la imagen.

Las claves van en **Environment variables** del stack, nunca en este repositorio.

## Datos

Todo lo que hay que conservar está en el volumen `web-viajes-datos`: `viajes.db` y `archivos/`. Sobrevive a las actualizaciones, pero se pierde si borras el volumen. Todavía no hay copia de seguridad automática.

## Desarrollo

Con Node 26, `npm start` arranca la web en el puerto 3000 y `npm test` pasa las pruebas.
