# The website as one small, non-root container.
#
#   docker buildx build --platform linux/amd64 -t travelamulet-frontend .
#   docker run -p 3000:3000 travelamulet-frontend
#
# Set while building, because the browser's code carries them:
#   NEXT_PUBLIC_APP_URL       where the site is served
#   NEXT_PUBLIC_API_BASE_URL  the API as the visitor's browser reaches it
# Set while running, and free to change without a new image:
#   SERVER_API_ORIGIN         the API as this server reaches it, for the docs
#                             and legal pages; an address inside the cluster is
#                             fine. Defaults to the public API address.
#   PORT                      defaults to 3000
#
# GET /healthz answers 200 once the server is up. It does not ask the API.

# Built on the builder's own architecture: the output is JavaScript only.
FROM --platform=$BUILDPLATFORM oven/bun:1.3.11-slim AS bun

# Bun installs the packages; Next runs on Node, here as in the running image.
FROM --platform=$BUILDPLATFORM node:24-slim AS build
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app
COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile --ignore-scripts
COPY . .
ARG NEXT_PUBLIC_APP_URL=https://travelamulet.yashjani.com
ARG NEXT_PUBLIC_API_BASE_URL=https://travelamulet-api.yashjani.com
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL \
    NEXT_OUTPUT=standalone \
    NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production
# The image optimiser is off (next.config.ts), so its native library, which is
# also the only part tied to a CPU, stays behind.
RUN node node_modules/next/dist/bin/next build \
    && rm -rf .next/standalone/node_modules/sharp .next/standalone/node_modules/@img

FROM node:24-alpine AS run
WORKDIR /app
# npm and its friends are only weight, and only risk, in a running server
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
    /usr/local/bin/corepack /opt/yarn*
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
COPY --from=build --chown=1000:1000 /app/.next/standalone ./
COPY --from=build --chown=1000:1000 /app/.next/static ./.next/static
USER 1000:1000
EXPOSE 3000
CMD ["node", "server.js"]
