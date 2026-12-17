# KojiAuto production image (SQLite volume).
# Build: docker build -t koji-auto .
# Run:   docker compose up --build
# The SQLite database lives in /app/data (mounted as a volume by docker-compose.yml).
FROM node:24-bookworm-slim

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# Copy source first: npm ci runs `prisma generate` in postinstall and needs the schema/config.
COPY . .

RUN npm ci
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

# Apply migrations on startup, then start Next.js.
CMD ["sh", "-c", "npx prisma migrate deploy && npm start"]
