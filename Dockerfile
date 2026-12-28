FROM node:26-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
# El volumen hereda este dueño al crearse.
RUN mkdir /datos && chown node:node /datos
ENV CARPETA_DATOS=/datos
VOLUME /datos
USER node
CMD ["node", "src/index.js"]
