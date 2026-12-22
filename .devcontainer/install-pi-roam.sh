set -eu

for dir in "$HOME/.config/pi" "$HOME/.local/share/pi" "$HOME/.local/state/pi"; do
    mountpoint -q "$dir" || { echo "Missing Pi Roam host mount: $dir" >&2; exit 1; }
    probe=$(mktemp "$dir/.write-test.XXXXXXXX")
    rm "$probe"
done

mkdir -p "$HOME/.local/lib"
npm install --global --prefix "$HOME/.local" --ignore-scripts @earendil-works/pi-roam@1.11.0
"$HOME/.local/bin/pi-roam" paths --json > /dev/null
