#!/bin/bash
METAL=${METAL:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && while [ ! -e light.sh ] && [ "$PWD" != / ]; do cd ..; done; pwd -W 2>/dev/null || pwd)}
set -e; F=$(cd "$(dirname "$0")" && pwd); L=$1; C=$2; shift 2
node "$F/apply.mjs" "$L" >/dev/null; mkdir -p "$L/checks"; cp "$F"/check-*.ts "$L/checks/"; cd "$L"
bash $METAL/light.sh film node node_modules/tsx/dist/cli.mjs --conditions=react-server checks/$C.ts "$@"
