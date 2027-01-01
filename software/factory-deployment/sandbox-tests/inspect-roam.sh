set -euo pipefail
export LC_ALL=C
trap 'exit 23' ERR
[[ $(id -u) != 0 && $(id -un) == "$expected_user" ]]
[[ $pid =~ ^[1-9][0-9]*$ && $port =~ ^[0-9]+$ ]]
[[ $(stat -c %u "/proc/$pid") == "$(id -u)" ]]
trap 'exit 24' ERR
status=$("$node" "$roam" status --dir "$store" 2>/dev/null)
field() { awk -v key="$1" '$1 == key {print $2}' <<<"$status"; }
[[ $(field pid) == "$pid" && $(field version) == 1.11.0 ]]
[[ $(field port) == "$port" && $(field workers) == none ]]
trap 'exit 25' ERR
ss -H -ltnp | awk -v pid="$pid" -v port="$port" '
  index($0, "pid=" pid ",") || $4 ~ (":" port "$") {
    if (!index($0, "pid=" pid ",") || $4 != "127.0.0.1:" port) unexpected = 1
    count++
  }
  END { exit (unexpected || count != 1) }
'
trap 'exit 26' ERR
code=$(curl -q --noproxy '*' --max-time 25 -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/")
[[ $code == 200 ]]
printf '%s\n' 'Roam 1.11.0 non-root; no workers; loopback only; HTTP 200'
