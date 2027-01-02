# La página ya compilada, servida por Caddy. Se construye desde la raíz: docker build -f apps/web/Dockerfile .
FROM node:26-bookworm-slim AS build
WORKDIR /app
COPY . .
# AULA=1 muestra las clases: necesitan el servicio de cuentas (apps/classroom).
ARG AULA=
ENV AULA=$AULA
RUN npm ci --no-audit --no-fund && npm run build

FROM caddy:2-alpine
COPY apps/web/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/apps/web/dist /srv
USER 1000
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile"]
