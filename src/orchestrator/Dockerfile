FROM index.docker.io/library/node:22-slim
LABEL application="Orama"
LABEL maintainer="University of Brasilia"
LABEL component="Orchestrator"
WORKDIR "/orchestrator/src"
ARG TERRAFORM_VERSION=1.17.3
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl grep unzip zip rsync \
    && curl -sL https://aka.ms/InstallAzureCLIDeb | bash \
    && ARCH=$(dpkg --print-architecture) \
    && curl -fsSL "https://releases.hashicorp.com/terraform/${TERRAFORM_VERSION}/terraform_${TERRAFORM_VERSION}_linux_${ARCH}.zip" -o /tmp/terraform.zip \
    && unzip -q /tmp/terraform.zip -d /usr/local/bin \
    && rm -f /tmp/terraform.zip \
    && chmod +x /usr/local/bin/terraform \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*
COPY src/package.json /orchestrator/src/package.json
RUN npm install --omit=dev --omit=optional --no-audit --no-fund && npm cache clean --force
COPY . /orchestrator
ENTRYPOINT [ "node", "index.js" ]
