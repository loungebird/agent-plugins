#!/usr/bin/env bash
set -euo pipefail
command -v node >/dev/null || { echo 'Node.js 24 is required' >&2; exit 1; }
command -v python3 >/dev/null || { echo 'Python 3.9 or later is required' >&2; exit 1; }
node -e 'if (Number(process.versions.node.split(".")[0]) < 24) { console.error("Node.js 24 or later is required"); process.exit(1); }'
python3 -c 'import sys; assert sys.version_info >= (3, 9), "Python 3.9 or later is required"'
echo 'Plugin worktree ready.' >&2
