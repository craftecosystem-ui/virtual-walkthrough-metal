#!/bin/bash
METAL=${METAL:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && while [ ! -e light.sh ] && [ "$PWD" != / ]; do cd ..; done; pwd -W 2>/dev/null || pwd)}
cd "$(dirname "$0")/make" || exit 1
export PYTHONDONTWRITEBYTECODE=1
exec bash $METAL/light.sh stairs ${PY:-python} -X utf8 "$@"
