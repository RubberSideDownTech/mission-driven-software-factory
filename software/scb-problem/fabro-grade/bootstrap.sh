set -euo pipefail
umask 077
inbox=$1
count=$2
bundle=$3
runtime=$4
required=$5
test "$(uname -m)" = x86_64
test "$(id -u)" = 0
test "$(df -Pk /opt | awk 'END {print $4}')" -ge "$required"
test ! -e /opt/scb-lab
test ! -e /opt/scb-job
for tool in unshare ip gcc setpriv tar xz sha256sum git timeout; do command -v "$tool" >/dev/null; done
mkdir -p "$inbox"
chmod 700 "$inbox"
trap 'rm -rf "$inbox"' EXIT
until [ "$(cat "$inbox/ready" 2>/dev/null || true)" = "$bundle" ]; do
  test "$SECONDS" -lt 330
  sleep 1
done
for ((i=0; i<count; ++i)); do
  cat "$inbox/chunk-$i"
  rm "$inbox/chunk-$i"
done > "$inbox/package.tar"
printf '%s  %s\n' "$bundle" "$inbox/package.tar" | sha256sum -c -
tar -xf "$inbox/package.tar" -C "$inbox" --no-same-owner
rm "$inbox/package.tar"
printf '%s  %s\n' "$runtime" "$inbox/grade.tar.xz" | sha256sum -c -
tar -xJpf "$inbox/grade.tar.xz" -C /opt --no-same-owner
chmod 644 /opt/scb-lab/scb/.git/index /opt/scb-lab/problems/.git/index
if ! test -x /opt/scb-lab/guard; then
  gcc -Wall -Werror -O2 /opt/scb-lab/guard.c -o /opt/scb-lab/guard
  chmod 755 /opt/scb-lab/guard
fi
mkdir -m 755 /opt/scb-job
tar -xf "$inbox/cli.tar" -C /opt/scb-job --no-same-owner
chmod -R a+rX /opt/scb-job
ln -s /opt/scb-lab/node_modules /opt/scb-job/software/scb-problem/node_modules
install -o 65534 -m 400 "$inbox/request.json" /opt/scb-job/request.json
result=$(mktemp -d /tmp/scb-result.XXXXXXXX)
chown 65534:65534 "$result"
(
  cd "$result"
  exec unshare --net -- sh -ec '
    ip link set lo up
    links=$(ip -o link show)
    test "$(printf "%s\\n" "$links" | cut -d: -f2)" = " lo"
    exec setpriv --reuid=65534 --regid=65534 --clear-groups --no-new-privs \
      env -i HOME=/tmp TMPDIR=/tmp PATH=/opt/scb-lab/bin:/usr/local/bin:/usr/bin:/bin \
      /opt/scb-lab/bin/bun /opt/scb-job/software/scb-problem/fabro-grade/worker.ts
  '
)
test -f "$result/scb-result.json"
for artifact in "$result"/scb-result.*; do
  test -f "$artifact"
  test ! -L "$artifact"
  mv "$artifact" .
done
