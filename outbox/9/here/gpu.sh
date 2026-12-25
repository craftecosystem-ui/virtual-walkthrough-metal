#!/bin/bash
shift
case $1 in [0-9]*) shift ;; esac
exec "$@"
