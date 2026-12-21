FROM mcr.microsoft.com/devcontainers/base:noble
RUN apt-get update && apt-get install -y --no-install-recommends gcc libc6-dev linux-libc-dev libseccomp2 \
    && rm -rf /var/lib/apt/lists/*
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
