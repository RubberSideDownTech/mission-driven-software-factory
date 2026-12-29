set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
trap 'exit 21' ERR
id_url=http://169.254.169.254/computeMetadata/v1/instance/id
actual=$(curl -q --noproxy '*' --fail --max-time 5 -s -H 'Metadata-Flavor: Google' "$id_url")
[[ $actual == "$1" ]]
expected_user=factory-roam
unit=factory-roam.service
trap 'exit 22' ERR
systemctl is-enabled --quiet "$unit"
systemctl is-active --quiet "$unit"
pid=$(systemctl show --property=MainPID --value "$unit")
port=8799
node=/opt/factory/node/bin/node
roam=/opt/factory/node/lib/node_modules/@earendil-works/pi-roam/dist/pi-roam.js
store=/var/lib/factory-roam/store
