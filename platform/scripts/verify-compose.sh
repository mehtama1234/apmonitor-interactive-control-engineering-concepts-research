#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
compose=(docker compose -f docker-compose.yml)

export CONTROL_OS_API_PORT="${CONTROL_OS_API_PORT:-18000}"
export CONTROL_OS_STUDIO_PORT="${CONTROL_OS_STUDIO_PORT:-13000}"
export NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-http://localhost:${CONTROL_OS_API_PORT}}"
export CONTROL_OS_BUILD_REVISION="${CONTROL_OS_BUILD_REVISION:-compose-smoke}"

"${compose[@]}" config --quiet
cleanup() {
  "${compose[@]}" down --remove-orphans
}
trap cleanup EXIT

wait_healthy() {
  local service="$1"
  local container_id=""
  local health=""
  for _ in $(seq 1 30); do
    container_id="$("${compose[@]}" ps -q "$service")"
    if [[ -n "$container_id" ]]; then
      health="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$container_id" 2>/dev/null || true)"
      if [[ "$health" == "healthy" ]]; then
        return 0
      fi
    fi
    sleep 2
  done
  "${compose[@]}" ps
  "${compose[@]}" logs "$service"
  return 1
}

assert_runtime_security() {
  local service="$1"
  local expected_user="$2"
  local container_port="$3"
  local host_port="$4"
  local container_id
  container_id="$("${compose[@]}" ps -q "$service")"
  docker inspect "$container_id" | python3 -c '
import json, sys
container = json.load(sys.stdin)[0]
expected_user, container_port, host_port = sys.argv[1:]
assert container["Config"]["User"] == expected_user, container["Config"]["User"]
assert container["HostConfig"]["ReadonlyRootfs"] is True
assert "ALL" in container["HostConfig"]["CapDrop"]
assert "no-new-privileges:true" in container["HostConfig"]["SecurityOpt"]
bindings = container["NetworkSettings"]["Ports"][container_port + "/tcp"]
assert bindings == [{"HostIp": "127.0.0.1", "HostPort": host_port}], bindings
' "$expected_user" "$container_port" "$host_port"
}

# Build separately before startup. `up --build` may build both services
# concurrently even with Compose's parallelism limit, causing avoidable peak
# storage use under the managed Docker VFS driver.
"${compose[@]}" build backend
"${compose[@]}" build frontend
"${compose[@]}" up -d --no-build
wait_healthy backend
wait_healthy frontend

health="$(curl --fail --silent --show-error "http://127.0.0.1:${CONTROL_OS_API_PORT}/api/v1/health")"
[[ "$health" == '{"status":"ok"}' ]]
curl --fail --silent --show-error --output /dev/null "http://127.0.0.1:${CONTROL_OS_STUDIO_PORT}/"
curl --fail --silent --show-error --output /dev/null "http://127.0.0.1:${CONTROL_OS_STUDIO_PORT}/pilot.html"
curl --fail --silent --show-error --output /dev/null "http://127.0.0.1:${CONTROL_OS_STUDIO_PORT}/study.html"

assert_runtime_security backend 10001:10001 8000 "$CONTROL_OS_API_PORT"
assert_runtime_security frontend 101:101 3000 "$CONTROL_OS_STUDIO_PORT"

"${compose[@]}" exec -T backend python -c \
  'import importlib.util; assert importlib.util.find_spec("pytest") is None; assert importlib.util.find_spec("httpx") is None'
"${compose[@]}" exec -T frontend sh -c \
  "grep -R -l '${NEXT_PUBLIC_API_URL}' /usr/share/nginx/html/_next/static >/dev/null"

echo "Compose stack is healthy, loopback-only, non-root, read-only, and serving the studio plus both review routes."
