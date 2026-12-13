FROM index.docker.io/library/node:22-slim
LABEL application="Orama"
LABEL maintainer="University of Brasilia"
LABEL component="Backend"
WORKDIR "/backend"
COPY package.json /backend/package.json
RUN npm i -g knex --no-audit --no-fund
RUN npm install --omit=dev --omit=optional --no-audit --no-fund && npm cache clean --force
COPY . /backend
EXPOSE 3001
CMD knex migrate:latest && npm start
