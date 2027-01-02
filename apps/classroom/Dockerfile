# El servicio de clases y cuentas. Se construye desde la raíz: docker build -f apps/classroom/Dockerfile .
# Sin dependencias: Node ejecuta TypeScript y trae SQLite. De las lecciones solo usa la lista y la regla de ayuda.
FROM node:26-bookworm-slim
WORKDIR /app
COPY apps/classroom/package.json apps/classroom/
COPY apps/classroom/src/*.ts apps/classroom/src/
COPY packages/lessons/package.json packages/lessons/
COPY packages/lessons/src/routes.ts packages/lessons/src/tries.ts packages/lessons/src/
RUN mkdir -p node_modules/@learn-micro /data && ln -s ../../packages/lessons node_modules/@learn-micro/lessons && rm apps/classroom/src/*.test.ts && chown node /data
ENV DATA=/data/cuentas.db
EXPOSE 8788
# En Railway el disco es de root: allí hace falta la variable RAILWAY_RUN_UID=0.
USER node
CMD ["node", "apps/classroom/src/server.ts"]
