#!/bin/bash
cd "$(dirname "$0")" && d=see/${1:-before-fifth} && mkdir -p "$d" && cp -p see/eye-*.png "$d"/
