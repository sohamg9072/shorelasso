#!/usr/bin/env bash
# Minimal logging wrapper: run an easyeda-pro CLI command and keep stdout JSON + stderr.
# Usage: scripts/run_invoke.sh <log_name_without_ext> <easyeda-pro args...>
set -u
LOG_NAME="$1"; shift
OUT="logs/${LOG_NAME}.json"
ERR="logs/${LOG_NAME}.stderr.log"
ELECTRON_DISABLE_SANDBOX=1 easyeda-pro "$@" >"$OUT" 2>"$ERR"
RC=$?
echo "exit=${RC} log=${OUT} stderr=${ERR}"
cat "$OUT"
exit "$RC"
