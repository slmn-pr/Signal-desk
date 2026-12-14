FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN npm install --global bun@1.4.5
COPY package.json bun.lock ./
COPY apps/web/package.json apps/web/package.json
RUN bun install --filter @signaldesk/web --frozen-lockfile
COPY apps/web apps/web
ARG NEXT_PUBLIC_GRAPHQL_URL=http://localhost:4000/graphql
ENV NEXT_PUBLIC_GRAPHQL_URL=$NEXT_PUBLIC_GRAPHQL_URL
RUN bun run --filter @signaldesk/web build

FROM nginx:1.27-alpine AS runtime
COPY --from=build /app/apps/web/out /usr/share/nginx/html
EXPOSE 80
