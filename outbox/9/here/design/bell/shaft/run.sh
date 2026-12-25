#!/bin/bash
cd "$(dirname "$0")" || exit 1
PYTHONIOENCODING=utf-8 ${PY:-python} -X utf8 forms.py "$@"
