#!/bin/zsh
set -u

payload="$(cat)"

should_lint="$(
  printf "%s" "$payload" | /usr/bin/python3 -c '
import json
import re
import sys

try:
    data = json.loads(sys.stdin.read() or "{}")
except Exception:
    print("yes")
    raise SystemExit

command = str(data.get("tool_input", {}).get("command", ""))

if not command:
    print("yes")
    raise SystemExit

paths = set()
for match in re.finditer(r"^\*\*\* (?:Add|Update|Delete) File: (.+)$", command, re.M):
    paths.add(match.group(1).strip())

if not paths:
    print("yes")
    raise SystemExit

ignored_prefixes = (".docs/",)
lint_extensions = (
    ".js",
    ".jsx",
    ".ts",
    ".tsx",
    ".mjs",
    ".cjs",
    ".css",
    ".json",
)

for path in paths:
    if path.startswith(ignored_prefixes):
        continue
    if path.endswith(lint_extensions):
        print("yes")
        raise SystemExit

print("no")
'
)"

if [[ "$should_lint" != "yes" ]]; then
  exit 0
fi

exec bun run lint
