#!/bin/bash
# bash make.sh voice | sky | body      shapes only, from any folder; needs python with numpy, scipy, pillow
set -e
cd "$(cd "$(dirname "$0")" && pwd)" && "${PYTHON:-python}" "$1.py" && "${PYTHON:-python}" rough_all.py "$@"
