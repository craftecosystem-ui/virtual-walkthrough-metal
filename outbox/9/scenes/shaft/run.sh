#!/bin/bash
cd "$(dirname "$0")" || exit 1
PYTHONIOENCODING=utf-8 ../../../venv/Scripts/python.exe -X utf8 forms.py "$@"
