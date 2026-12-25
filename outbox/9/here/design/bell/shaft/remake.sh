#!/bin/bash
cd "$(dirname "$0")" || exit 1
PY="${PYTHON:-python} -X utf8"
$PY shaft_skins.py lattices walls && for k in house market field voice body sky lamp; do $PY shaft_web.py $k check || exit 1; done; $PY light.py; $PY loose.py | grep -v " 0 loose"; echo remade
