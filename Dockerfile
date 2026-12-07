# One-container BrandBrain for a pilot host (Railway, Fly, Render).
# Web app runs the jobs inline (BB_INLINE_JOBS defaults on), storage is PGlite + files
# under /data (mount a persistent volume there). No Postgres, no S3, no separate worker.
# Scale later with docker-compose.yml (Postgres + MinIO + worker).
FROM mcr.microsoft.com/playwright:v1.63.0-noble
RUN corepack enable && corepack prepare pnpm@10.28.0 --activate
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm -F web build
COPY packages/engine/fonts /usr/local/share/fonts/brandbrain
RUN fc-cache -f
ENV NODE_ENV=production BB_STORAGE=dev BB_DATA_DIR=/data PORT=3000
RUN mkdir -p /data
EXPOSE 3000
CMD ["pnpm", "-F", "web", "start"]
