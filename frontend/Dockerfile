# Etapa 1: gera o build de produção do React com o Vite.
FROM node:22-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# O Vite embute VITE_API_URL no JavaScript durante o build, por isso ela é
# um argumento de build (definido no compose.yml), não uma variável de execução.
ARG VITE_API_URL=http://localhost:8000
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# Etapa 2: serve só os arquivos estáticos com o Nginx (sem Node, sem código-fonte).
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
