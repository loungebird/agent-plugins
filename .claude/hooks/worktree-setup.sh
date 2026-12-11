#!/usr/bin/env bash
set -euo pipefail
event="${1:-}"
[[ "$event" == SessionStart || "$event" == PostToolUse ]] || exit 1
target="$(node -e '
  const fs = require("node:fs");
  const payload = JSON.parse(fs.readFileSync(0, "utf8"));
  const target = payload.tool_response?.worktreePath || payload.cwd;
  if (typeof target === "string") process.stdout.write(target);
')"
[[ -n "$target" && -d "$target" ]] || exit 0
while IFS='=' read -r name _; do [[ "$name" == GIT_* ]] && unset "$name"; done < <(env)
project_root="$(cd "$(dirname "$0")/../.." && pwd -P)"
target_root="$(git -C "$target" rev-parse --show-toplevel 2>/dev/null)" || exit 0
target_common="$(git -C "$target_root" rev-parse --path-format=absolute --git-common-dir 2>/dev/null)" || exit 0
project_common="$(git -C "$project_root" rev-parse --path-format=absolute --git-common-dir 2>/dev/null)" || exit 0
[[ "$(cd "$target_common" && pwd -P)" == "$(cd "$project_common" && pwd -P)" ]] || exit 0
(cd "$target_root" && bash scripts/setup.sh)
EVENT="$event" node -e '
const text = "Loungebird plugin worktree ready.";
process.stdout.write(JSON.stringify({systemMessage: text, hookSpecificOutput: {hookEventName: process.env.EVENT, additionalContext: text}}));
'
