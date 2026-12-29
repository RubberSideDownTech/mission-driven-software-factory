FROM --platform=linux/amd64 ubuntu:24.04 AS offline
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    ca-certificates curl git gcc libc6-dev linux-libc-dev unzip xz-utils
COPY offline/fetch /usr/local/bin/fetch-pin
COPY offline/ /tmp/bootstrap/
WORKDIR /opt/scb-lab
RUN bash /tmp/bootstrap/provision
USER 65534:65534
RUN --network=none bash /tmp/bootstrap/verify-seed
USER root
RUN bash /tmp/bootstrap/seal

FROM mcr.microsoft.com/devcontainers/base:noble
COPY --from=offline /opt/grade.tar.xz /opt/grade.sha256 /opt/grade.kib /opt/
COPY --from=offline /opt/scb-lab/problems /opt/problems
COPY scb /opt/scb-cli/scb
COPY fabro /opt/scb-client/fabro
COPY install-gitleaks.sh /tmp/
RUN sh /tmp/install-gitleaks.sh /usr/local/bin && rm /tmp/install-gitleaks.sh
RUN set -eu; version=1.4.5; case "$(dpkg --print-architecture)" in \
    arm64) arch=aarch64; sum=18656a3bf0ea5641f5796ae4213b75255579a70a0fded2f337933785568cdf84 ;; \
    amd64) arch=x64; sum=94559b3b528995a49452f9f2404cec74f2efd7d06e0a000a8cd214b02c3666eb ;; \
    *) exit 1 ;; esac; \
    tmp=$(mktemp -d); cd "$tmp"; name="bun-linux-$arch"; \
    curl -fsSL --retry 3 "https://github.com/oven-sh/bun/releases/download/bun-v$version/$name.zip" -o bun.zip; \
    echo "$sum  bun.zip" | sha256sum -c -; \
    unzip -q bun.zip "$name/bun"; install -m 0755 "$name/bun" /usr/local/bin/bun; \
    ln -s bun /usr/local/bin/bunx; test "$(bun --version)" = "$version"; \
    cd /; rm -rf "$tmp"
COPY install-reviewers.sh reviewer-home.sh /tmp/
RUN sh /tmp/install-reviewers.sh /usr/local && rm /tmp/install-reviewers.sh /tmp/reviewer-home.sh
COPY install-fabro.sh /tmp/install-fabro.sh
RUN sh /tmp/install-fabro.sh /usr/local/bin && rm /tmp/install-fabro.sh

RUN mkdir -p \
    /home/vscode/.config/pi \
    /home/vscode/.local/bin \
    /home/vscode/.local/lib \
    /home/vscode/.local/share/pi \
    /home/vscode/.local/state/pi \
    /home/vscode/.pi/agent \
    /home/vscode/.fabro \
    /home/vscode/.factory-traces \
    && chown -R vscode:vscode \
    /home/vscode/.config \
    /home/vscode/.local \
    /home/vscode/.pi \
    /home/vscode/.fabro \
    /home/vscode/.factory-traces
