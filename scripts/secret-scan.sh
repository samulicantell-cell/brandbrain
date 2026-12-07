#!/usr/bin/env bash
# Secret scan over tracked files: API keys, private keys, tokens, inline passwords. Exit 1 on any hit.
# tests/golden/sites/ holds public website snapshots (third-party data, no secrets of ours) and is skipped.
set -uo pipefail
cd "$(dirname "$0")/.."
patterns='sk-ant-[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9]{32,}|AKIA[0-9A-Z]{16}|re_[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|xox[baprs]-[A-Za-z0-9-]{10,}|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----|AIza[0-9A-Za-z_-]{30,}|(password|passwd|secret|api[_-]?key)\s*[=:]\s*["'"'"'][^"'"'"'$\{][^"'"'"']{7,}["'"'"']'
hits=$(git ls-files -z | xargs -0 grep -nIE "$patterns" 2>/dev/null | grep -vE '^(\.env\.example|scripts/secret-scan\.sh|THIRD_PARTY\.md|docs/|BLOCKERS\.md|tests/golden/sites/)' | grep -vE 'placeholder|example|dummy|brandbrain:brandbrain' || true)
if [[ -n "$hits" ]]; then echo "✗ possible secrets:"; echo "$hits"; exit 1; fi
tracked_env=$(git ls-files | grep -E '(^|/)\.env(\.[a-z]+)?$' | grep -v '\.env\.example$' || true)
if [[ -n "$tracked_env" ]]; then echo "✗ env files tracked: $tracked_env"; exit 1; fi
echo "✓ secret scan clean ($(git ls-files | wc -l) files)"
