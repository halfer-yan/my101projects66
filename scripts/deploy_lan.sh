#!/usr/bin/env bash
# 把发布页本体部署到局域网 .12（hinas）的 /var/www/wky（nginx 8080 的站点根目录）。
# 只覆盖首页与静态资源（index.html / assets / data/meta.json），不动 tools/（由 sync_tools.py 自动维护）。
#
# 用法：
#   HINAS_PASS='SSH密码' ./scripts/deploy_lan.sh
# 可选环境变量：
#   HINAS_HOST=192.168.1.12   HINAS_USER=root   HINAS_DIR=/var/www/wky
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
HOST="${HINAS_HOST:-192.168.1.12}"
USER_="${HINAS_USER:-root}"
DIR="${HINAS_DIR:-/var/www/wky}"
: "${HINAS_PASS:?请先设置 HINAS_PASS 环境变量（.12 的 SSH 密码）}"

ASK="$(mktemp)"
trap 'rm -f "$ASK"' EXIT
printf '#!/bin/sh\nprintf "%%s\\n" %q\n' "$HINAS_PASS" > "$ASK"
chmod 700 "$ASK"

SSH_OPTS=(-o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o ConnectTimeout=8
          -o PreferredAuthentications=password -o PubkeyAuthentication=no -o LogLevel=ERROR)

run_ssh() {
  SSH_ASKPASS="$ASK" SSH_ASKPASS_REQUIRE=force setsid -w ssh "${SSH_OPTS[@]}" "$USER_@$HOST" "$1"
}

echo "1/3 备份远端旧首页与样式…"
run_ssh "cd '$DIR' && ts=\$(date +%Y%m%d-%H%M%S) && [ -f index.html ] && cp -a index.html index.html.bak-\$ts; [ -f assets/style.css ] && cp -a assets/style.css assets/style.css.bak-\$ts; echo backup-ok"

echo "2/3 上传 index.html / assets / data/meta.json …"
tar -C "$ROOT" -cf - index.html assets data/meta.json | run_ssh "tar --no-same-owner -xf - -C '$DIR' && chmod -R a+rX '$DIR/index.html' '$DIR/assets' '$DIR/data' && echo upload-ok"

echo "3/3 验证…"
if curl -fsS -m 10 "http://$HOST:8080/?t=$(date +%s)" | grep -q 'halfer 的工具箱'; then
  echo "OK → http://$HOST:8080/"
else
  echo "验证失败：首页未返回新内容" >&2
  exit 1
fi
