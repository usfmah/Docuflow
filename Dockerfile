FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev
FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/dist dist
COPY package.json migrate.mjs invite.mjs openapi.json ./
COPY migrations migrations
ENV NODE_ENV=production BIND=0.0.0.0
USER node
CMD ["node","dist/main.js"]
