FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN npm install --global bun@1.4.5
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/package.json
RUN bun install --filter @signaldesk/api --frozen-lockfile
COPY apps/api apps/api
RUN bun run --filter @signaldesk/api build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/api/package.json ./apps/api/package.json
COPY --from=build /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /app/apps/api/dist ./apps/api/dist
EXPOSE 4000
CMD ["node", "apps/api/dist/server.js"]
