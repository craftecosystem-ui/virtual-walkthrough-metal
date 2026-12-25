#!/bin/bash
cd "$(dirname "$0")"
up() { local d=$PWD; while [ ! -e "$d/$1" ] && [ "$d" != / ]; do d=$(dirname "$d"); done; echo "$d/$1"; }
export PYTHONIOENCODING=utf-8 UV_THREADPOOL_SIZE=1
s=$1; shift
case $s in *.mjs) set -- node --max-old-space-size=1300 "$s" "$@";; *) set -- "${PY:-python}" -X utf8 "$s" "$@";; esac
bash "$(up light.sh)" outside timeout 110 "$@" < /dev/null
