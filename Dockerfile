FROM postgres:15-bookworm

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    curl \
    git \
    redis-server \
    redis-tools \
    ca-certificates \
    gnupg \
  && mkdir -p /etc/apt/keyrings \
  && curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg \
  && echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_20.x nodistro main" | tee /etc/apt/sources.list.d/nodesource.list \
  && apt-get update \
  && apt-get install -y --no-install-recommends nodejs \
  && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci

COPY . .
RUN chmod +x docker-entrypoint.sh

RUN npx prisma generate

RUN git init \
  && git config user.email "docker@example.local" \
  && git config user.name "Docker Builder" \
  && git add . \
  && git commit -m "Initial project state"

RUN npm run build

EXPOSE 3000

CMD ["./docker-entrypoint.sh"]
