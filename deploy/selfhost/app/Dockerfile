# syntax=docker/dockerfile:1
# RoadSource app image: Node server build of the TanStack Start app.
# Build context is the repository root:
#   docker build -f deploy/selfhost/app/Dockerfile \
#     --build-arg VITE_SUPABASE_URL=https://api.example.com \
#     --build-arg VITE_SUPABASE_PUBLISHABLE_KEY=<anon key> -t roadsource-app:<commit> .

FROM node:22.21.1-bookworm-slim AS build
RUN npm install -g bun@1.4.5
WORKDIR /src
COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile
COPY . .
# Browser-facing settings are compiled into the bundle. Both values are public by design
# (the anon key ships to every browser); server secrets are never build arguments.
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
ARG VITE_SUPABASE_PROJECT_ID=selfhosted
RUN test -n "$VITE_SUPABASE_URL" && test -n "$VITE_SUPABASE_PUBLISHABLE_KEY"
RUN node deploy/selfhost/app/prepare-source.mjs
ENV NITRO_PRESET=node-server
RUN bun run build && test -f .output/server/index.mjs

FROM node:22.21.1-bookworm-slim AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=build --chown=node:node /src/.output ./.output
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/public/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", ".output/server/index.mjs"]
