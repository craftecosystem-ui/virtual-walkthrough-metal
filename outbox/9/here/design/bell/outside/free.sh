#!/bin/bash
f=$(powershell -NoProfile -c "[int]((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1024)" | tr -d '\r')
[ "$f" -ge 3000 ] || { echo "only $f MB free, stopping"; exit 76; }
