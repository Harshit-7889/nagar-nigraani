FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
COPY apps/web/package.json apps/web/
COPY server/package.json server/
COPY packages/contracts/package.json packages/contracts/
COPY packages/runtime/package.json packages/runtime/
COPY services/ai/package.json services/ai/
COPY services/auth/package.json services/auth/
COPY services/complaints/package.json services/complaints/
COPY services/notifications/package.json services/notifications/

RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --workspace server --no-audit --no-fund
COPY packages/ packages/
ENV NODE_ENV=production
USER node
COPY server/src/gateway.js server/src/
COPY server/src/routes/ server/src/routes/
CMD ["node", "server/src/gateway.js"]
