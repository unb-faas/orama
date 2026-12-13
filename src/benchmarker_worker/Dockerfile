FROM index.docker.io/library/node:22-slim
LABEL application="Orama"
LABEL maintainer="University of Brasilia"
LABEL component="Benchmarker Worker"
ARG JMETER_VERSION=5.6.3
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl default-jre-headless \
    && curl -fsSL "https://archive.apache.org/dist/jmeter/binaries/apache-jmeter-${JMETER_VERSION}.tgz" -o /tmp/jmeter.tgz \
    && tar -xzf /tmp/jmeter.tgz -C /opt \
    && rm -f /tmp/jmeter.tgz \
    && ln -s "/opt/apache-jmeter-${JMETER_VERSION}/bin/jmeter" /usr/local/bin/jmeter \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*
ENV JMETER_HOME="/opt/apache-jmeter-${JMETER_VERSION}"
WORKDIR "/benchmarker_worker/src"
COPY src/package.json /benchmarker_worker/src/package.json
RUN npm install --omit=dev --omit=optional --no-audit --no-fund && npm cache clean --force
COPY . /benchmarker_worker
RUN jmeter -v
ENTRYPOINT [ "node", "index.js" ]
