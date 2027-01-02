# syntax=docker/dockerfile:1

FROM node:22-alpine AS builder

WORKDIR /app

ENV CI=true

RUN npm install -g pnpm@10.28.2

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY packages ./packages

RUN pnpm install --frozen-lockfile

# 默认沿用 .env.prod 的同源配置；需要时可通过 --build-arg 覆盖
ARG VITE_BASE_URL=/
ARG VITE_BASE_API=/api
ENV VITE_BASE_URL=${VITE_BASE_URL}
ENV VITE_BASE_API=${VITE_BASE_API}

RUN pnpm build:portal

FROM nginx:1.27-alpine AS runner

ENV API_UPSTREAM=http://host.docker.internal:3010

COPY docker/nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /app/packages/douyin-portal/dist /usr/share/nginx/html

EXPOSE 80
