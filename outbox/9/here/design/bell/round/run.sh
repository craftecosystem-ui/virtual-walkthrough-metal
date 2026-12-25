#!/bin/bash
METAL=${METAL:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && while [ ! -e light.sh ] && [ "$PWD" != / ]; do cd ..; done; pwd -W 2>/dev/null || pwd)}
cd "$(dirname "$0")/make" && exec bash $METAL/light.sh round ${PY:-python} -X utf8 -I -c 'import os, runpy, sys; sys.path.insert(0, os.getcwd()); sys.argv = sys.argv[1:]; runpy.run_path(sys.argv[0], run_name="__main__")' "$@"
