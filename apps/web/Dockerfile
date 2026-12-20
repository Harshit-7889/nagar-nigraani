FROM node:24-bookworm-slim AS manifests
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

FROM manifests AS web-build
RUN --mount=type=cache,target=/root/.npm npm ci --workspace apps/web --no-audit --no-fund
COPY packages/contracts/ packages/contracts/
COPY apps/web/ apps/web/
ARG VITE_CLOUDINARY_CLOUD_NAME
ARG VITE_CLOUDINARY_UPLOAD_PRESET
ENV VITE_API_BASE_URL=/api
RUN npm run build

FROM nginx:alpine AS frontend
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web-build /app/dist/ /usr/share/nginx/html/
