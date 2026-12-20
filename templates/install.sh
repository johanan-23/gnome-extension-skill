#!/bin/bash
# Copy the test kit into an extension repository.
#
#   bash templates/install.sh /path/to/repo
#
# The repository keeps its extension in extension/ (metadata.json there).
# Existing files are never overwritten: each one that differs is listed so
# you can merge it by hand. Run `npm install` in the repository afterwards.
set -euo pipefail
src="$(cd "$(dirname "$0")" && pwd)"
dest="${1:?usage: install.sh /path/to/extension-repo}"
[[ -f "$dest/extension/metadata.json" ]] \
    || { echo "$dest/extension/metadata.json not found; move the extension into extension/ first" >&2; exit 1; }

copied=0 kept=()
while IFS= read -r -d '' file; do
    rel="${file#"$src"/}"
    case "$rel" in install.sh|.gitignore.add) continue ;; esac
    if [[ -e "$dest/$rel" ]]; then
        cmp -s "$file" "$dest/$rel" || kept+=("$rel")
        continue
    fi
    mkdir -p "$dest/$(dirname "$rel")"
    cp "$file" "$dest/$rel"
    copied=$((copied + 1))
done < <(find "$src" -type f -print0)
chmod +x "$dest"/tools/*.sh "$dest"/tools/*.py

touch "$dest/.gitignore"
while IFS= read -r line; do
    grep -qxF "$line" "$dest/.gitignore" || echo "$line" >>"$dest/.gitignore"
done <"$src/.gitignore.add"

echo "copied $copied files into $dest"
if ((${#kept[@]})); then
    echo "kept your existing copies of these (merge by hand if you want the kit's):"
    printf '  %s\n' "${kept[@]}"
fi
cat <<'NEXT'
Next:
  1. Edit tests/ui/config.js (data folders, a prefs row per setting) and
     tests/ui/adapter.js (indicator role, ready, quiet).
  2. Match the matrix in .github/workflows/ci.yml to shell-version.
  3. npm install && bash tools/preflight.sh
NEXT
