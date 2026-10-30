FROM node:24-bookworm-slim@sha256:c86ecead9e55a5210ac1727de38a4ca840bf03dcaf34dc9749addbf383b1920c

ARG OBSIDIAN_SHA256=e70b7cd63787e7f798a84fec453f5c446b91877bd3f612e8fb98e9b76cc81120
ARG OBSIDIAN_VERSION=1.14.4

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    fonts-dejavu-core \
    fonts-liberation \
    libasound2 \
    libatk-bridge2.0-0 \
    libatspi2.0-0 \
    libcups2 \
    libdrm2 \
    libgbm1 \
    libgtk-3-0 \
    libnss3 \
    libxcomposite1 \
    libxdamage1 \
    libxrandr2 \
    libxss1 \
    libxtst6 \
    rsync \
    xauth \
    xvfb \
 && rm -rf /var/lib/apt/lists/*

RUN npm install --global pnpm@12.3.4

RUN curl -fsSL -o /tmp/obsidian.tar.gz \
      "https://github.com/obsidianmd/obsidian-releases/releases/download/v${OBSIDIAN_VERSION}/obsidian-${OBSIDIAN_VERSION}.tar.gz" \
 && echo "${OBSIDIAN_SHA256}  /tmp/obsidian.tar.gz" | sha256sum -c - \
 && mkdir -p /opt/obsidian \
 && tar -xzf /tmp/obsidian.tar.gz -C /opt/obsidian --strip-components=1 \
 && rm /tmp/obsidian.tar.gz

ENV OBSIDIAN_BIN=/opt/obsidian/obsidian

RUN mkdir -p /deps /opt/e2e /opt/pnpm-store /work /out \
 && chown --recursive node:node /deps /opt/pnpm-store /work /out

USER node

ENV PUPPETEER_SKIP_DOWNLOAD=1

WORKDIR /deps
COPY --chown=node:node .npmrc package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --store-dir /opt/pnpm-store

COPY --chmod=755 docker/e2e/entrypoint.sh /usr/local/bin/e2e-entrypoint
COPY --chmod=644 docker/e2e/Dockerfile /opt/e2e/Dockerfile

WORKDIR /work
ENTRYPOINT ["/usr/local/bin/e2e-entrypoint"]
