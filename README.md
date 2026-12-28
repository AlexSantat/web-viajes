# Web de viajes

Web familiar para planificar viajes. De momento es solo la base: una página de inicio, una base de datos SQLite vacía y una carpeta para archivos. **Todavía no tiene control de acceso**, así que no debe guardar nada privado.

## Arrancar

La web comparte red de Docker con Nginx Proxy Manager. Para ver cómo se llama esa red:

```sh
docker ps    # busca el nombre del contenedor de Nginx Proxy Manager
docker inspect -f '{{range $red, $_ := .NetworkSettings.Networks}}{{println $red}}{{end}}' NOMBRE_DEL_CONTENEDOR
```

Copia `.env.example` a `.env`, pon ahí la red en `RED_PROXY` y arranca. Si sale `bridge`, crea antes una red (`docker network create proxy`) y conecta a ella Nginx Proxy Manager (`docker network connect proxy NOMBRE_DEL_CONTENEDOR`); añádela también a su configuración para que no se pierda al recrearlo.

```sh
cp .env.example .env
docker compose up -d --build
curl http://127.0.0.1:3000/salud   # responde "ok"
```

Si tu usuario no es el 1000 (`id -u`) o el puerto 3000 está ocupado, cambia también `USUARIO` o `PUERTO` en `.env`.

## Publicar

En Nginx Proxy Manager, añade un *Proxy Host* con tu subdominio, esquema `http`, destino `web-viajes` y puerto `3000`. El puerto es siempre el 3000, aunque cambies `PUERTO`. El certificado HTTPS se pide en la pestaña *SSL*.

## Datos

Todo lo que hay que conservar está en `datos/`: `viajes.db` y `archivos/`. No se sube a git. Todavía no hay copia de seguridad automática; para hacer una a mano, para antes la web con `docker compose stop`.

## Pruebas

Con Node 26: `npm test`.
