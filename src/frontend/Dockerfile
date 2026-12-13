FROM index.docker.io/library/node:22-slim
LABEL application="Orama"
LABEL maintainer="University of Brasilia"
LABEL component="Frontend"
WORKDIR "/frontend"
COPY package.json /frontend/package.json
RUN npm install --no-audit --no-fund && npm cache clean --force
COPY . /frontend
EXPOSE 3000
CMD ["npm", "start"]
