#!/usr/bin/env bash
set -euo pipefail

export DATABASE_URL="${DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:5432/complaint_system?schema=public}"
export REDIS_URL="${REDIS_URL:-redis://127.0.0.1:6379}"
export JWT_SECRET="${JWT_SECRET:-complaint-system-docker-secret}"
export JWT_EXPIRES_IN="${JWT_EXPIRES_IN:-24h}"
export PORT="${PORT:-3000}"

PGDATA="/var/lib/postgresql/data"

redis-server --daemonize yes

if [ ! -s "$PGDATA/PG_VERSION" ]; then
  mkdir -p "$PGDATA"
  chown -R postgres:postgres "$PGDATA"
  chmod 700 "$PGDATA"
  su - postgres -c "/usr/lib/postgresql/15/bin/initdb -D $PGDATA"
  
  echo "host all all 127.0.0.1/32 trust" >> "$PGDATA/pg_hba.conf"
  echo "host all all ::1/128 trust" >> "$PGDATA/pg_hba.conf"
  echo "listen_addresses='127.0.0.1'" >> "$PGDATA/postgresql.conf"
fi

chown -R postgres:postgres "$PGDATA"
su - postgres -c "/usr/lib/postgresql/15/bin/pg_ctl -D $PGDATA -w start"

until su - postgres -c "/usr/lib/postgresql/15/bin/pg_isready -h 127.0.0.1 -p 5432" >/dev/null 2>&1; do
  sleep 1
done

until redis-cli -h 127.0.0.1 -p 6379 ping >/dev/null 2>&1; do
  sleep 1
done

su - postgres -c "psql -c \"ALTER USER postgres WITH PASSWORD 'postgres';\""

if ! su - postgres -c "psql -tAc \"SELECT 1 FROM pg_database WHERE datname = 'complaint_system'\"" | grep -q 1; then
  su - postgres -c "createdb complaint_system"
fi

npx prisma db push
npx prisma db seed

exec npm run start:prod
