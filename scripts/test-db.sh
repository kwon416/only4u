#!/usr/bin/env bash
# Docker로 임시 Postgres를 띄워 마이그레이션과 시나리오 테스트를 실행한다. 실제 Supabase에는 접속하지 않는다.
set -euo pipefail
cd "$(dirname "$0")/.."
NAME=only4u-pgtest-$$
docker run -d --rm --name "$NAME" -e POSTGRES_PASSWORD=test postgres:15-alpine >/dev/null
trap 'docker rm -f "$NAME" >/dev/null 2>&1 || true' EXIT
for _ in $(seq 1 30); do docker exec "$NAME" pg_isready -U postgres >/dev/null 2>&1 && break; sleep 1; done
sleep 1
psql_run() { docker exec -i "$NAME" psql -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
psql_run < supabase/tests/00_supabase_stub.sql
for f in supabase/migrations/*.sql; do psql_run < "$f" 2>/dev/null; done
# 시나리오 파일(10_, 20_, …)을 한 세션에서 순서대로 실행한다. 중간에 실패하면 끝 표시가 출력되지 않는다.
OUT=$( { cat supabase/tests/[1-9][0-9]_*.sql; printf '\n\\echo ALL_TESTS_PASSED\n'; } | psql_run 2>&1 || true)
echo "$OUT" | grep -oE "(PASS|FAIL) .*" || true
if echo "$OUT" | grep -q "ALL_TESTS_PASSED"; then
  echo "통과: $(echo "$OUT" | grep -c 'PASS ')개"
else
  echo "$OUT" | grep -E "ERROR|FAIL" >&2
  exit 1
fi
