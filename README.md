# Web de viajes

Web familiar para planificar viajes. De momento es solo la base: una página de inicio, una base de datos SQLite vacía y una carpeta para archivos. **Todavía no tiene control de acceso**, así que no debe guardar nada privado.

## Arrancar

```sh
docker compose up -d --build
curl http://127.0.0.1:3000/salud   # responde "ok"
```

Si tu usuario no es el 1000 (`id -u`), o el puerto 3000 está ocupado, crea un archivo `.env`:

```sh
USUARIO=1001:1001
PUERTO=3010
```

## Publicar con nginx

`despliegue/nginx.conf.example` sirve si nginx está instalado en el propio Ubuntu. Si has cambiado `PUERTO`, cámbialo también ahí. Si nginx corre en un contenedor, no llegará a `127.0.0.1` del servidor: los dos contenedores tendrán que compartir una red de Docker.

## Datos

Todo lo que hay que conservar está en `datos/`: `viajes.db` y `archivos/`. No se sube a git. Todavía no hay copia de seguridad automática; para hacer una a mano, para antes la web con `docker compose stop`.

## Pruebas

Con Node 26: `npm test`.
