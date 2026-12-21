#!/bin/sh
# Container entrypoint: bring the database schema up to date, add the reference content (idempotent), then serve.
# Set SKIP_DB_SETUP=true to start the server without touching the database.
set -e

if [ "$SKIP_DB_SETUP" != "true" ]; then
  echo "Applying database migrations..."
  ./node_modules/.bin/prisma migrate deploy
  echo "Seeding reference content..."
  ./node_modules/.bin/tsx prisma/seed.ts
fi

exec node server.js
