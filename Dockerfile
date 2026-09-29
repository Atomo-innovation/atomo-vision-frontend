# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Stage 1: build — compile the Vite/React app to static assets.
# Vite env vars are baked in at build time, so they must be passed as
# build args (see docker-compose.yml -> frontend.build.args).
# ---------------------------------------------------------------------------
FROM node:20-alpine AS build

WORKDIR /app

# Install deps first (cached unless package files change). package-lock.json
# is the source of truth; npm ci gives a clean, reproducible install.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Build-time API configuration. Defaults match the existing .env.example.
# The browser runs outside the Docker network, so this must be a
# host-reachable URL (http://localhost:8000), never the internal
# "backend" service hostname. We leave it empty here so it makes
# relative requests, which Nginx proxies to the backend.
ARG VITE_APP_API_URL=""
ARG VITE_APP_ENABLE_API_MOCKING=false
ENV VITE_APP_API_URL=${VITE_APP_API_URL} \
    VITE_APP_ENABLE_API_MOCKING=${VITE_APP_ENABLE_API_MOCKING}

RUN npm run build

# ---------------------------------------------------------------------------
# Stage 2: serve — Nginx serving the static build. No Node / dev server in
# the final image.
# ---------------------------------------------------------------------------
FROM nginx:1.27-alpine AS runtime

# nginx.conf is a template: the image's entrypoint renders it with envsubst.
COPY nginx.conf /etc/nginx/templates/default.conf.template
ENV BACKEND_UPSTREAM=host.docker.internal:8000 \
    GO2RTC_UPSTREAM=192.168.1.21:1984 \
    MEDIAMTX_UPSTREAM=192.168.1.35:8889 \
    NATS_WS_UPSTREAM=192.168.1.31:9222
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80 81

HEALTHCHECK --interval=10s --timeout=3s --retries=5 \
    CMD wget -qO- http://127.0.0.1:80/ >/dev/null 2>&1 || wget -qO- http://127.0.0.1:81/ >/dev/null 2>&1 || exit 1

CMD ["nginx", "-g", "daemon off;"]
