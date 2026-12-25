#!/bin/bash
cd "$(dirname "$0")"
G=$PWD; while [ ! -e "$G/gpu.sh" ] && [ "$G" != / ]; do G=$(dirname "$G"); done
bash "$G/gpu.sh" outside ${GB:-3} bash "$PWD/slot.sh"
