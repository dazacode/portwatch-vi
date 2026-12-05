# The site as it runs on shasta. Built by viportlive-update from the repo's main branch.
FROM node:26-bookworm-slim AS build
LABEL app=viportlive
WORKDIR /app
ENV CI=1
RUN npm install -g pnpm@10.12.1
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# NEXT_PUBLIC_* is fixed at build time; the rest is read by the server too (lib/site.ts, lib/data.ts).
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_SITE_URL=https://viportlive.com \
    SITE_ENV=production \
    DATA_REPO=dazacode/portwatch-vi \
    DATA_REF=main
RUN pnpm build && pnpm prune --prod --ignore-scripts

FROM node:26-bookworm-slim
LABEL app=viportlive
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_SITE_URL=https://viportlive.com \
    SITE_ENV=production \
    DATA_REPO=dazacode/portwatch-vi \
    DATA_REF=main \
    PORT=3200 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app /app
USER node
EXPOSE 3200
CMD ["node", "node_modules/next/dist/bin/next", "start", "-p", "3200", "-H", "0.0.0.0"]
