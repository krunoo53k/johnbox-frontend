#!/usr/bin/env bash
# Install git hooks from .githooks/ into .git/hooks/
# Run once after cloning: bash scripts/install-hooks.sh

set -euo pipefail

HOOKS_DIR=".githooks"
GIT_HOOKS_DIR=".git/hooks"

if [ ! -d "$HOOKS_DIR" ]; then
    echo "ERROR: $HOOKS_DIR directory not found."
    exit 1
fi

if [ ! -d "$GIT_HOOKS_DIR" ]; then
    echo "ERROR: .git/hooks directory not found. Not a git repo?"
    exit 1
fi

for hook in "$HOOKS_DIR"/*; do
    name=$(basename "$hook")
    cp "$hook" "$GIT_HOOKS_DIR/$name"
    chmod +x "$GIT_HOOKS_DIR/$name"
    echo "Installed: $name"
done

echo "Git hooks installed successfully."
