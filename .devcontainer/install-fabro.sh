#!/bin/sh
# Install the pinned Linux GNU release into the supplied bin directory.
set -eu
# Includes the Daytona cursor-based sandbox listing fix (fabro-sh/fabro@00984ce).
version=0.423.0-nightly.0
arch=$(uname -m)
case "$arch" in
  aarch64) digest=db2a5140742cbef03464344467516c89d6ebf38b98fc0a7d716d144af15856c7 ;;
  x86_64) digest=604cdc83825677144b4350fba6273cbe027a8fff3168d67fc98bbbc3b892bc05 ;;
  *) echo "Unsupported Fabro architecture: $arch" >&2; exit 1 ;;
esac
dest=${1:-/usr/local/bin}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
name=fabro-$arch-unknown-linux-gnu
curl --fail --silent --show-error --location --retry 3 \
  "https://github.com/fabro-sh/fabro/releases/download/v$version/$name.tar.gz" -o "$tmp/archive"
(cd "$tmp" && printf '%s  archive\n' "$digest" | sha256sum -c -)
tar -xzf "$tmp/archive" -C "$tmp" "$name/fabro"
install -d "$dest"
install -m 0755 "$tmp/$name/fabro" "$dest/fabro"
"$dest/fabro" --no-upgrade-check --version
