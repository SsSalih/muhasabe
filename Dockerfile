FROM node:24-alpine
WORKDIR /uygulama
COPY package.json ./
COPY src ./src
COPY public ./public
COPY araclar ./araclar
ENV VERI_KLASORU=/veri PORT=4100
USER node
CMD ["node", "--disable-warning=ExperimentalWarning", "src/server.js"]
