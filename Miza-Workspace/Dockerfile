FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/miza
ENV NEXT_TELEMETRY_DISABLED=1 TZ=Asia/Ho_Chi_Minh API_ORIGIN=http://api:4000
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && chown -R node:node .next
USER node
CMD ["npm","run","web","--","-H","0.0.0.0"]
