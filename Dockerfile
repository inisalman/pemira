# docker build = image produksi untuk EasyPanel (P8-02).
# Build di mesin luar VPS bila tersedia; docker push ke registry EasyPanel.
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm run build \
 && pnpm exec tsc --target ES2022 --module ESNext --moduleResolution Bundler --outDir .output/server/ops --rootDir . --skipLibCheck --esModuleInterop database/migrate.ts database/create-admin.ts \
 && printf '{"type":"module"}\n' > .output/server/ops/package.json \
 && cp -R database/migrations .output/server/ops/database/migrations

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production \
    NITRO_PORT=3000 \
    NITRO_HOST=0.0.0.0
RUN addgroup -S app && adduser -S app -G app
COPY --from=build /app/.output .output
COPY --from=build /app/package.json .
USER app
EXPOSE 3000
# Migrations:   node .output/server/ops/database/migrate.js (requires DATABASE_URL or NUXT_DATABASE_URL)
# Create admin: node .output/server/ops/database/create-admin.js <identifier> <password>
CMD ["node", ".output/server/index.mjs"]
