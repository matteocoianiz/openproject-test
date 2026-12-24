#!/bin/bash
set -eo pipefail
export HOME=/home/app APP_PATH="${APP_PATH:-/app}" PORT="${PORT:-80}"
cd "$APP_PATH"

STATE=$(mktemp -d)

# Holds requests open while the setup runs, because Vercel pauses idle containers.
serve_message() {
  exec ruby -rsocket -e '
    message, state = ARGV
    server = TCPServer.new("0.0.0.0", ENV.fetch("PORT").to_i)
    loop do
      Thread.new(server.accept) do |client|
        while (line = client.gets) && line != "\r\n"; end
        240.times { File.exist?("#{state}/done") ? break : sleep(1) } if state
        body = "<!doctype html><meta charset=utf-8><meta http-equiv=refresh content=10><title>OpenProject</title><p>#{message}</p>"
        client.write("HTTP/1.1 503 Service Unavailable\r\nContent-Type: text/html; charset=utf-8\r\nRetry-After: 10\r\nContent-Length: #{body.bytesize}\r\nConnection: close\r\n\r\n#{body}")
        client.close
      rescue IOError, SystemCallError
        nil
      end
    end
  ' "$@"
}

for name in DATABASE_URL SECRET_KEY_BASE; do
  if [ -z "${!name}" ]; then
    echo "$name is missing"
    serve_message "OpenProject is built, but $name is not configured yet."
  fi
done

# Neon's pooled address does not support the session locks used below and by Rails migrations.
MAIN_URL="${DATABASE_URL_UNPOOLED:-$DATABASE_URL}"
url_for() { sed -E "s#^([a-z]+://[^/]+/)[^?]*#\1$1#" <<<"$MAIN_URL"; }
query() { psql -qtAX -v ON_ERROR_STOP=1 "$@"; }

db_exists() { [ "$(query "$MAIN_URL" -c "SELECT 1 FROM pg_database WHERE datname = 'openproject'")" = 1 ]; }

CODE_VERSION=$(grep -oE "^\('[0-9]+'\)" db/structure.sql | tr -dc '0-9\n' | sort -n | tail -1)
db_version() { query "$(url_for openproject)" -c "SELECT max(version::bigint) FROM schema_migrations"; }

is_ready() { db_exists && [ "$(db_version)" -ge "$CODE_VERSION" ]; }

setup() {
  set -eo pipefail
  coproc LOCK { query "$MAIN_URL"; }
  echo "SELECT 'locked' FROM pg_advisory_lock(7265001);" >&"${LOCK[1]}"
  read -r -u "${LOCK[0]}" locked
  [ "$locked" = locked ]

  if ! db_exists; then
    echo "Setting up a new database"
    query "$MAIN_URL" -c "DROP DATABASE IF EXISTS openproject_setup WITH (FORCE)"
    query "$MAIN_URL" -c "CREATE DATABASE openproject_setup"
    DATABASE_URL=$(url_for openproject_setup) "$APP_PATH/docker/prod/seeder"
    query "$MAIN_URL" -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'openproject_setup'" >/dev/null
    query "$MAIN_URL" -c "ALTER DATABASE openproject_setup RENAME TO openproject"
    echo "Database setup finished"
  elif ! is_ready; then
    echo "Updating the database"
    DATABASE_URL=$(url_for openproject) "$APP_PATH/docker/prod/seeder"
    echo "Database update finished"
  fi
}

if ! is_ready; then
  serve_message "OpenProject is preparing its database. This page reloads by itself." "$STATE" &
  placeholder=$!
  set +e
  (setup)
  status=$?
  set -e
  touch "$STATE/done"
  sleep 2
  kill "$placeholder"
  wait "$placeholder" 2>/dev/null || true
  if [ $status -ne 0 ]; then
    echo "Database setup failed with status $status"
    serve_message "The database setup failed. The runtime logs show why."
  fi
fi

DATABASE_URL=$(url_for openproject)
export DATABASE_URL LD_PRELOAD=libjemalloc.so.2

# Rails boots slower than Vercel's startup timeout. Puma takes over this already open socket (LISTEN_FDS).
exec ruby -rsocket -e '
  socket = TCPServer.new("0.0.0.0", ENV.fetch("PORT").to_i)
  socket.listen(1024)
  exec({ "LISTEN_FDS" => "1", "LISTEN_PID" => Process.pid.to_s }, "bash", "#{ENV.fetch("APP_PATH")}/docker/prod/web", 3 => socket)
'
