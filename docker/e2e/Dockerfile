FROM node:24-bookworm-slim@sha256:c86ecead9e55a5210ac1727de38a4ca840bf03dcaf34dc9749addbf383b1920c

ARG ANKI_CONNECT_SHA256=dac969b9dc65c4711966a85b3ad387b33a7cd8cf31943cd283eef74f9c782cce
ARG ANKI_CONNECT_VERSION=23.10.29.0
ARG ANKI_SHA256=d70e01971a7aa190b189927573ee643f2525ff840eafaecc7a8f8cde505650b3
ARG ANKI_VERSION=26.09.3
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
    libb2-1 \
    libcups2 \
    libdbus-1-3 \
    libdouble-conversion3 \
    libdrm2 \
    libegl1 \
    libfreetype6 \
    libgbm1 \
    libgl1 \
    libglib2.0-0 \
    libgraphite2-3 \
    libgtk-3-0 \
    libharfbuzz0b \
    libice6 \
    libjpeg62-turbo \
    libmd4c0 \
    libnss3 \
    libpcre2-16-0 \
    libpng16-16 \
    libsm6 \
    libsqlite3-0 \
    libx11-6 \
    libxcb-cursor0 \
    libxcb-icccm4 \
    libxcb-image0 \
    libxcb-keysyms1 \
    libxcb-randr0 \
    libxcb-render-util0 \
    libxcb-shape0 \
    libxcb-sync1 \
    libxcb-xinerama0 \
    libxcb-xkb1 \
    libxcomposite1 \
    libxdamage1 \
    libxext6 \
    libxi6 \
    libxkbcommon-x11-0 \
    libxkbcommon0 \
    libxrandr2 \
    libxrender1 \
    libxss1 \
    libxtst6 \
    rsync \
    unzip \
    xauth \
    xvfb \
    zstd \
 && rm -rf /var/lib/apt/lists/*

RUN npm install --global pnpm@12.3.4

RUN curl -fsSL -o /tmp/obsidian.tar.gz \
      "https://github.com/obsidianmd/obsidian-releases/releases/download/v${OBSIDIAN_VERSION}/obsidian-${OBSIDIAN_VERSION}.tar.gz" \
 && echo "${OBSIDIAN_SHA256}  /tmp/obsidian.tar.gz" | sha256sum -c - \
 && mkdir -p /opt/obsidian \
 && tar -xzf /tmp/obsidian.tar.gz -C /opt/obsidian --strip-components=1 \
 && rm /tmp/obsidian.tar.gz

RUN curl -fsSL -o /tmp/anki.tar.zst \
      "https://github.com/ankitects/anki/releases/download/${ANKI_VERSION}/anki-${ANKI_VERSION}-linux-x86_64.tar.zst" \
 && echo "${ANKI_SHA256}  /tmp/anki.tar.zst" | sha256sum -c - \
 && mkdir -p /opt/anki \
 && tar --zstd -xf /tmp/anki.tar.zst -C /opt/anki --strip-components=1 \
 && rm /tmp/anki.tar.zst

RUN curl -fsSL -o /tmp/ankiconnect.zip \
      "https://github.com/FooSoft/anki-connect/releases/download/${ANKI_CONNECT_VERSION}/AnkiConnect.zip" \
 && echo "${ANKI_CONNECT_SHA256}  /tmp/ankiconnect.zip" | sha256sum -c - \
 && mkdir -p /opt/anki-connect \
 && unzip -q /tmp/ankiconnect.zip -d /opt/anki-connect \
 && rm /tmp/ankiconnect.zip \
 && printf '%s' '{"name":"AnkiConnect","mod":1,"min_point_version":0,"max_point_version":0,"branch_index":0}' > /opt/anki-connect/meta.json

ENV ANKI_BIN=/opt/anki/anki
ENV ANKI_CONNECT_DIR=/opt/anki-connect
ENV OBSIDIAN_BIN=/opt/obsidian/obsidian

RUN mkdir -p /deps /opt/pnpm-store /work /out \
 && chown --recursive node:node /deps /opt/pnpm-store /work /out

USER node

ENV PUPPETEER_SKIP_DOWNLOAD=1

WORKDIR /deps
COPY --chown=node:node .npmrc package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --store-dir /opt/pnpm-store

WORKDIR /work
