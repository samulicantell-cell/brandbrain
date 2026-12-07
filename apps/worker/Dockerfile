FROM mcr.microsoft.com/playwright:v1.63.0-noble
RUN corepack enable && corepack prepare pnpm@10.28.0 --activate
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile
# Pinned fonts for deterministic rendering
COPY packages/engine/fonts /usr/local/share/fonts/brandbrain
RUN fc-cache -f
CMD ["pnpm", "-F", "worker", "start"]
