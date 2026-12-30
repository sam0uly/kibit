FROM oven/bun:1.4.4-alpine AS build

WORKDIR /app

COPY package.json bun.lock ./
COPY packages/kibit/package.json packages/kibit/package.json
COPY web/package.json web/package.json
RUN bun install --frozen-lockfile

COPY packages/kibit packages/kibit
COPY web web
RUN bun run build

FROM nginx:1.27-alpine

COPY --from=build /app/web/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
