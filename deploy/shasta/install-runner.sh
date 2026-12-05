#!/bin/bash
# Installs N GitHub Actions runners for dazacode/portwatch-vi on shasta, as the locked-down user gha.
#   gh api -X POST repos/dazacode/portwatch-vi/actions/runners/registration-token --jq .token \
#     | ssh shasta 'sudo bash -s' < deploy/shasta/install-runner.sh
# Copy gha-hardening.conf to /tmp on shasta first. Set V and SHA from the release you install:
# https://github.com/actions/runner/releases (the linux-x64 SHA-256 is in the release notes).
set -e
V=2.338.2; SHA=baebf204307bac6193480852732f0aba2ae97b6c5597c244f4d5558390147c40
command -v gh >/dev/null || sudo apt-get install -y -qq gh >/dev/null
id gha >/dev/null 2>&1 || sudo useradd --system --create-home --home-dir /var/lib/gha --shell /usr/sbin/nologin gha
cd /var/lib/gha
T=/var/lib/gha/actions-runner-linux-x64-$V.tar.gz
[ -f $T ] || sudo -u gha curl -fsSL -o $T https://github.com/actions/runner/releases/download/v$V/$T
echo "$SHA  $T" | sha256sum -c --quiet
read -r TOKEN  # the registration token, from stdin
for i in 1 2; do
  D=/var/lib/gha/runner-$i
  if [ ! -f $D/.runner ]; then
    sudo -u gha mkdir -p $D && sudo -u gha tar -xzf $T -C $D
    [ $i = 1 ] && [ ! -f /var/lib/gha/.deps ] && sudo $D/bin/installdependencies.sh >/dev/null 2>&1 && touch /var/lib/gha/.deps || true
    cd $D && sudo -u gha ./config.sh --unattended --url https://github.com/dazacode/portwatch-vi --token "$TOKEN" --name shasta-$i --labels shasta --work _work --replace --disableupdate >/dev/null
    sudo ./svc.sh install gha >/dev/null
  fi
  U=actions.runner.dazacode-portwatch-vi.shasta-$i.service
  sudo mkdir -p /etc/systemd/system/$U.d && sudo install -m 644 /tmp/gha-hardening.conf /etc/systemd/system/$U.d/hardening.conf
done
sudo systemctl daemon-reload
for i in 1 2; do sudo systemctl restart actions.runner.dazacode-portwatch-vi.shasta-$i.service; done
sleep 5
systemctl is-active actions.runner.dazacode-portwatch-vi.shasta-1 actions.runner.dazacode-portwatch-vi.shasta-2
gh --version | head -1