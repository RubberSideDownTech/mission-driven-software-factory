#!/bin/sh
set -eu
prefix=${1:?installation prefix required}
lib=$prefix/lib/factory-review
claude=2.1.353
agy=1.6.1-5833254750781440
case "$(dpkg --print-architecture)" in
  arm64)
    arch=arm64
    platform=arm
    claude_sum=88c792e0d4dd8cdca9a2a31447e9bfb6b23bd90155685b4dc4a3ba5ac38792c0d4dcaf982cd05cef9f40dddc62cf9a9f200c6ca651257f396a31073e194eea9d
    agy_sum=285b61051acd1d6ff45caf837e7ec8c967fd19ebaae3f9f497f1e1518d90c7eed0cff59a5d210d59f52488655868e405f4fef4cd3d9c9908cd7288edf75cd474 ;;
  amd64)
    arch=x64
    platform=x64
    claude_sum=2cb56b6e8e49e03e3fffa23b7488230728966b5d5c2934b852b8fad4bc84e39e0f47ca1ae239e9f719835ea4e2859f6a77ab6f1a155ac701ef501b0cda1b6a72
    agy_sum=30b9f46b8d3574f6b264ea4599d98ef026e32b46e0bcb1605221d8e2796968adf7ab5e5fafefde73719bca5fc3cc481fdc2716061d0463c76961533e3ebcf2c0 ;;
  *) exit 1 ;;
esac

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
fetch() {
  curl -fsSL --retry 3 "$1" -o "$tmp/archive"
  echo "$2  $tmp/archive" | sha512sum -c -
  tar xzf "$tmp/archive" -C "$tmp" "$3"
}

pkg=claude-code-linux-$arch
fetch "https://registry.npmjs.org/@anthropic-ai/$pkg/-/$pkg-$claude.tgz" "$claude_sum" package/claude
fetch "https://storage.googleapis.com/antigravity-public/antigravity-cli/$agy/linux-$platform/cli_linux_$arch.tar.gz" "$agy_sum" antigravity

install -D -m 755 "$tmp/package/claude" "$lib/claude"
install -D -m 755 "$tmp/antigravity" "$lib/agy"
for tool in claude agy; do
  install -D -m 755 "$(dirname "$0")/reviewer-home.sh" "$prefix/bin/$tool"
  HOME=$tmp "$lib/$tool" --version
done
