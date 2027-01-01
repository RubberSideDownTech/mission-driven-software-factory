#!/bin/bash
set -euo pipefail
export PATH=/opt/factory/node/bin:/usr/sbin:/usr/bin:/sbin:/bin
if test -e /etc/systemd/system/factory-roam.service; then
  systemctl enable --now factory-roam.service
  exit 0
fi
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y --no-install-recommends ca-certificates curl iproute2 libatomic1 xz-utils
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl --fail --silent --show-error --max-time 180 -o "$tmp/node.tar.xz" https://nodejs.org/dist/v26.15.1/node-v26.15.1-linux-x64.tar.xz
echo "382e7f8a496c242fcfa2063d23d7904cb5b0629a6cb059e26548f047511e41ae  $tmp/node.tar.xz" | sha256sum -c -
install -d /opt/factory/node
tar -xJf "$tmp/node.tar.xz" --strip-components=1 -C /opt/factory/node
test "$(node --version)" = v26.15.1
npm install --global --prefix /opt/factory/node --ignore-scripts --no-fund --no-audit @earendil-works/pi-roam@1.11.0
id -u factory-roam >/dev/null 2>&1 || useradd --system --home-dir /var/lib/factory-roam --shell /usr/sbin/nologin factory-roam
cat >"$tmp/factory-roam.service" <<'UNIT'
[Unit]
Description=Private factory Roam trial
After=network-online.target

[Service]
User=factory-roam
StateDirectory=factory-roam
StateDirectoryMode=0700
WorkingDirectory=/var/lib/factory-roam
Environment=HOME=/var/lib/factory-roam
ExecStart=/opt/factory/node/bin/node /opt/factory/node/lib/node_modules/@earendil-works/pi-roam/dist/pi-roam.js server --dir /var/lib/factory-roam/store --port 8799
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
ProtectHome=true
ProtectSystem=strict
UMask=0077
StandardOutput=null
StandardError=null

[Install]
WantedBy=multi-user.target
UNIT
install -m 0644 "$tmp/factory-roam.service" /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now factory-roam.service
