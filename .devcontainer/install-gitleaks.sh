#!/bin/sh
set -eu
case "$(dpkg --print-architecture)" in
  arm64) arch=arm64; sum=eff65261156100e5d94a6b3dec313d532fddfe19ae1590bf7a2b4f2699128356 ;;
  amd64) arch=x64; sum=a65b5253807a68ac0cafa4414031fd740aeb55f54fb7e55f386acb52e6a840eb ;;
  *) exit 1 ;;
esac
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl -fsSL "https://github.com/gitleaks/gitleaks/releases/download/v8.28.0/gitleaks_8.28.0_linux_${arch}.tar.gz" -o "$tmp/gitleaks.tgz"
echo "$sum  $tmp/gitleaks.tgz" | sha256sum -c -
tar xzf "$tmp/gitleaks.tgz" -C "$1" gitleaks
