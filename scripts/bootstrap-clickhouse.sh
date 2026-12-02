#!/usr/bin/env bash
# Bootstrap a local ClickHouse server for the Superset DHIS2 staging engine.
#
# Idempotent — safe to run from `superset init`, post-install hooks or a
# CI step. Produces:
#
#   1. $CLICKHOUSE_HOME (default ~/.clickhouse-superset) with data/, logs/,
#      tmp/ dirs and a config.xml pinned to the port Superset expects
#      (CLICKHOUSE_HTTP_PORT, default 8124).
#   2. A running ClickHouse server bound to 127.0.0.1 on that port. No-op
#      if a server is already listening and responds to SELECT 1.
#   3. A ClickHouse user `$CLICKHOUSE_STAGING_USER` (default dhis2_user)
#      with ALL grants on $CLICKHOUSE_STAGING_DB and $CLICKHOUSE_SERVING_DB.
#
# Exits non-zero if the binary isn't installed; prints the install command.

set -euo pipefail

CLICKHOUSE_HOME="${CLICKHOUSE_HOME:-$HOME/.clickhouse-superset}"
CLICKHOUSE_HTTP_PORT="${CLICKHOUSE_HTTP_PORT:-8124}"
CLICKHOUSE_TCP_PORT="${CLICKHOUSE_TCP_PORT:-9001}"
CLICKHOUSE_STAGING_USER="${CLICKHOUSE_STAGING_USER:-dhis2_user}"
CLICKHOUSE_STAGING_DB="${CLICKHOUSE_STAGING_DB:-dhis2_staging}"
CLICKHOUSE_SERVING_DB="${CLICKHOUSE_SERVING_DB:-dhis2_serving}"
CLICKHOUSE_BIND="${CLICKHOUSE_BIND:-127.0.0.1}"
CLICKHOUSE_URL="http://${CLICKHOUSE_BIND}:${CLICKHOUSE_HTTP_PORT}"

log() { printf '[bootstrap-clickhouse] %s\n' "$*"; }

require_binary() {
  if ! command -v clickhouse >/dev/null 2>&1; then
    cat <<EOF >&2
ERROR: 'clickhouse' binary not found on PATH.

Install with one of:
  macOS:    brew install clickhouse
  Linux:    curl https://clickhouse.com/ | sh && sudo ./clickhouse install
  Docker:   docker run -d -p 8124:8124 -p 9001:9000 clickhouse/clickhouse-server

Then re-run: scripts/bootstrap-clickhouse.sh
EOF
    exit 1
  fi
}

write_config() {
  mkdir -p "$CLICKHOUSE_HOME"/{data,logs,tmp,user_files,access,format_schemas,user_scripts,metadata}
  local cfg="$CLICKHOUSE_HOME/config.xml"
  if [ -f "$cfg" ]; then
    log "config already exists at $cfg"
    return
  fi
  log "writing $cfg (http_port=$CLICKHOUSE_HTTP_PORT tcp_port=$CLICKHOUSE_TCP_PORT)"
  cat >"$cfg" <<XML
<?xml version="1.0"?>
<clickhouse>
  <logger>
    <level>warning</level>
    <log>$CLICKHOUSE_HOME/logs/clickhouse-server.log</log>
    <errorlog>$CLICKHOUSE_HOME/logs/clickhouse-server.err.log</errorlog>
    <size>100M</size>
    <count>3</count>
  </logger>
  <http_port>$CLICKHOUSE_HTTP_PORT</http_port>
  <tcp_port>$CLICKHOUSE_TCP_PORT</tcp_port>
  <listen_host>$CLICKHOUSE_BIND</listen_host>
  <max_connections>256</max_connections>
  <keep_alive_timeout>3</keep_alive_timeout>
  <max_concurrent_queries>50</max_concurrent_queries>
  <mark_cache_size>536870912</mark_cache_size>
  <path>$CLICKHOUSE_HOME/data/</path>
  <tmp_path>$CLICKHOUSE_HOME/tmp/</tmp_path>
  <user_files_path>$CLICKHOUSE_HOME/user_files/</user_files_path>
  <access_control_path>$CLICKHOUSE_HOME/access/</access_control_path>
  <format_schema_path>$CLICKHOUSE_HOME/format_schemas/</format_schema_path>
  <user_scripts_path>$CLICKHOUSE_HOME/user_scripts/</user_scripts_path>
  <users>
    <default>
      <password></password>
      <networks><ip>::1</ip><ip>127.0.0.1</ip></networks>
      <profile>default</profile>
      <quota>default</quota>
      <access_management>1</access_management>
    </default>
  </users>
  <profiles>
    <default>
      <max_memory_usage>10000000000</max_memory_usage>
      <use_uncompressed_cache>0</use_uncompressed_cache>
      <load_balancing>random</load_balancing>
    </default>
  </profiles>
  <quotas>
    <default>
      <interval>
        <duration>3600</duration><queries>0</queries><errors>0</errors>
        <result_rows>0</result_rows><read_rows>0</read_rows><execution_time>0</execution_time>
      </interval>
    </default>
  </quotas>
  <default_database>default</default_database>
  <mlock_executable>false</mlock_executable>
</clickhouse>
XML
}

is_up() {
  curl -fsS --max-time 2 "$CLICKHOUSE_URL/?query=SELECT+1" >/dev/null 2>&1
}

start_server() {
  if is_up; then
    log "server already responds on $CLICKHOUSE_URL"
    return
  fi
  log "starting server (config: $CLICKHOUSE_HOME/config.xml)"
  (
    cd "$CLICKHOUSE_HOME"
    nohup clickhouse server --config-file=./config.xml \
      >"$CLICKHOUSE_HOME/logs/server.out" 2>&1 &
    disown || true
  )
  # Wait up to 20s for readiness.
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    if is_up; then
      log "server up on $CLICKHOUSE_URL"
      return
    fi
    sleep 2
  done
  log "WARN: server didn't respond after 20s — tail of log:"
  tail -20 "$CLICKHOUSE_HOME/logs/server.out" >&2 || true
  exit 2
}

provision_user_and_dbs() {
  # Create databases via default superuser; we created the config with
  # access_management=1 so default can create users + grant.
  curl -fsS -X POST "$CLICKHOUSE_URL/" \
    --data "CREATE DATABASE IF NOT EXISTS $CLICKHOUSE_STAGING_DB" >/dev/null
  curl -fsS -X POST "$CLICKHOUSE_URL/" \
    --data "CREATE DATABASE IF NOT EXISTS $CLICKHOUSE_SERVING_DB" >/dev/null
  curl -fsS -X POST "$CLICKHOUSE_URL/" \
    --data "CREATE USER IF NOT EXISTS $CLICKHOUSE_STAGING_USER IDENTIFIED WITH no_password HOST ANY" >/dev/null
  curl -fsS -X POST "$CLICKHOUSE_URL/" \
    --data "GRANT CURRENT GRANTS(ALL ON *.*) TO $CLICKHOUSE_STAGING_USER WITH GRANT OPTION" >/dev/null 2>&1 || true
  curl -fsS -X POST "$CLICKHOUSE_URL/" \
    --data "GRANT ALL ON $CLICKHOUSE_STAGING_DB.* TO $CLICKHOUSE_STAGING_USER" >/dev/null
  curl -fsS -X POST "$CLICKHOUSE_URL/" \
    --data "GRANT ALL ON $CLICKHOUSE_SERVING_DB.* TO $CLICKHOUSE_STAGING_USER" >/dev/null
  curl -fsS -X POST "$CLICKHOUSE_URL/" \
    --data "GRANT ALL ON default.* TO $CLICKHOUSE_STAGING_USER" >/dev/null
  log "provisioned user=$CLICKHOUSE_STAGING_USER on dbs=$CLICKHOUSE_STAGING_DB,$CLICKHOUSE_SERVING_DB"
}

ensure_python_driver() {
  if [ -n "${SUPERSET_VENV_BIN:-}" ] && [ -x "$SUPERSET_VENV_BIN/pip" ]; then
    if ! "$SUPERSET_VENV_BIN/python" -c "import clickhouse_connect" >/dev/null 2>&1; then
      log "installing clickhouse-connect into $SUPERSET_VENV_BIN"
      "$SUPERSET_VENV_BIN/pip" install --quiet clickhouse-connect
    else
      log "clickhouse-connect already installed"
    fi
  fi
}

main() {
  require_binary
  write_config
  start_server
  provision_user_and_dbs
  ensure_python_driver
  log "ok — run SELECT currentUser() with: curl '$CLICKHOUSE_URL/?user=$CLICKHOUSE_STAGING_USER' --data 'SELECT currentUser()'"
}

main "$@"
