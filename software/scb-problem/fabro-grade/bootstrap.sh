set -euo pipefail
umask 077
inbox=$1
trap 'rm -rf "$inbox"' EXIT
read -r started _ < /proc/uptime
install=(bash -euo pipefail -s -- "$@")
if [ "$7" = experiment ]; then
  install=(timeout -k 1 410 "${install[@]}")
else
  started=0
fi
status=0
"${install[@]}" <<'INSTALL' || status=$?
inbox=$1
count=$2
bundle=$3
runtime=$4
required=$5
scratch=$6
test "$(uname -m)" = x86_64
test "$(id -u)" = 0
require_space() {
  local free
  free=$(df -Pk "$1" | awk 'END {print $4}')
  if ! test "$free" -ge "$2"; then
    echo "Insufficient space on $1: $free KiB free, $2 KiB required" >&2
    exit 1
  fi
}
require_space /opt "$required"
require_space /tmp "$required"
test ! -e /opt/scb-lab
test ! -e /opt/scb-job
for tool in unshare mount chroot ip gcc setpriv tar xz sha256sum git timeout; do command -v "$tool" >/dev/null; done
mkdir -p "$inbox"
chmod 700 "$inbox"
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
rm "$inbox/grade.tar.xz"
chmod 644 /opt/scb-lab/scb/.git/index /opt/scb-lab/problems/.git/index
mkdir -m 755 /opt/scb-job
tar -xf "$inbox/cli.tar" -C /opt/scb-job --no-same-owner
gcc -Wall -Werror -O2 /opt/scb-job/.devcontainer/offline/guard.c -o /opt/scb-job/guard
chmod 755 /opt/scb-job/guard
chmod -R a+rX /opt/scb-job
ln -s /opt/scb-lab/node_modules /opt/scb-job/software/scb-problem/node_modules
install -o 65534 -m 400 "$inbox/request.json" /opt/scb-job/request.json
rm "$inbox/cli.tar" "$inbox/request.json"
require_space /tmp "$scratch"
INSTALL
if [ "$status" = 124 ]; then
  printf '%s\n' '{"stopped":"installation"}' > scb-result.json
  exit 0
fi
test "$status" = 0 || exit "$status"
result=$(mktemp -d /tmp/scb-result.XXXXXXXX)
chown 65534:65534 "$result"
unshare --net --mount --propagation private -- bash -euo pipefail -s -- "$result" "$started" <<'ISOLATE'
ip link set lo up
links=$(ip -o link show)
test "$(printf "%s\n" "$links" | cut -d: -f2)" = " lo"
root=$(mktemp -d /tmp/scb-root.XXXXXXXX)
mount -t tmpfs -o nodev,nosuid,noexec,mode=0755,size=64m tmpfs "$root"
for path in /usr /bin /sbin /lib /lib64 /etc /dev /proc /sys /opt; do
  test -d "$path" || continue
  mkdir -m 755 "$root$path"
  mount --rbind "$path" "$root$path"
done
mkdir "$root/job" "$root/scb-private"
mount --bind "$1" "$root/job"
chown 65534:65534 "$root/scb-private"
ln -s /scb-private/active "$root/tmp"
exec chroot "$root" /usr/bin/setpriv --reuid=65534 --regid=65534 --clear-groups --no-new-privs \
  env -i HOME=/job TMPDIR=/job PATH=/opt/scb-lab/bin:/usr/local/bin:/usr/bin:/bin \
  /bin/sh -ec 'cd /job; exec bun /opt/scb-job/software/scb-problem/fabro-grade/worker.ts "$1"' sh "$2"
ISOLATE
test -f "$result/scb-result.json"
for artifact in "$result"/scb-result.*; do
  test -f "$artifact"
  test ! -L "$artifact"
  mv "$artifact" .
done
