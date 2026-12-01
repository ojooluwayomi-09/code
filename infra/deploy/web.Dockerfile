FROM node:24-alpine AS base
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile
ENV NEXT_TELEMETRY_DISABLED=1
# Needed at BUILD time: Next.js bakes the /api forwarding address and NEXT_PUBLIC_* values into the build.
# (Railway passes service variables to these automatically; Docker Compose via build args.)
ARG API_INTERNAL_URL
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_DEMO_INBOX_URL
ENV API_INTERNAL_URL=$API_INTERNAL_URL NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL NEXT_PUBLIC_DEMO_INBOX_URL=$NEXT_PUBLIC_DEMO_INBOX_URL
RUN pnpm turbo run build --filter=@r2t/web...

FROM node:24-alpine AS runtime
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
WORKDIR /repo
COPY --from=build /repo ./
USER node
EXPOSE 3000
# pnpm keeps `next` inside the web app (not in the root node_modules/.bin).
CMD ["node", "apps/web/node_modules/next/dist/bin/next", "start", "apps/web", "--port", "3000"]
