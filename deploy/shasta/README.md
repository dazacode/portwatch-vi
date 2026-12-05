# Hosting on shasta

The site runs on the VPS reached as `ssh shasta` (Debian, Docker), behind Cloudflare. Vercel hosted it
until 5 December 2026.

```
visitor → Cloudflare (DNS, TLS, www → apex) → tunnel shasta-backend → 127.0.0.1:3200 → container viportlive
```

- **Domains**: registered at Porkbun, nameservers at Cloudflare. viportlive.com, isgta6onpc.com and
  their `www` names are routes of the remotely managed tunnel `shasta-backend`, which also serves
  origin.edushasta.lol. Edit its ingress list in place; never replace it whole.
- **Container**: `viportlive.service` runs the `viportlive:current` image on 127.0.0.1:3200. Keys
  from `.env.example` go in `/etc/viportlive/viportlive.env` (root only); restart with
  `sudo systemctl restart viportlive`.
- **Deploys**: `viportlive-update.timer` runs `viportlive-update` every 3 minutes. It fetches `main`
  into `/opt/viportlive/src` and builds a new image only when something outside `data/` changed,
  because the site reads `data/` from GitHub at runtime. If the new build doesn't answer, it goes back
  to `viportlive:previous`. See what it did with `journalctl -u viportlive-update`.

## GitHub Actions

All workflows run on two self-hosted runners here, `shasta-1` and `shasta-2` (label `shasta`), as the
system user `gha` (home `/var/lib/gha`, no sudo, no Docker). Each runner service has
`gha-hardening.conf` as a drop-in: it can write only to `/var/lib/gha`, runs at low CPU and I/O priority
behind the site, and is capped at 6 GB. The Cloudflare Worker in `timer/` still starts the scheduled
workflows. Pull requests run CI on GitHub's machines (`ci.yml`), so code from forks never runs here.

- Status: `systemctl status 'actions.runner.dazacode-portwatch-vi.shasta-*'`, or the repository's
  Settings, Actions, Runners.
- Runners don't update themselves (`--disableupdate`). To update, install the new release with
  `install-runner.sh` after removing the old ones (`./svc.sh uninstall`, `./config.sh remove`).

## Set it up again

```sh
sudo git clone https://github.com/dazacode/portwatch-vi.git /opt/viportlive/src
sudo mkdir -p /opt/viportlive/deploy /etc/viportlive
sudo install -m 755 /opt/viportlive/src/deploy/shasta/viportlive-update /usr/local/sbin/
sudo install -m 644 /opt/viportlive/src/deploy/shasta/viportlive{,-update}.service \
  /opt/viportlive/src/deploy/shasta/viportlive-update.timer /etc/systemd/system/
printf "REFRESH_SECRET=%s\nCHALLENGE_SECRET=%s\n" "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" \
  | sudo install -m 600 /dev/stdin /etc/viportlive/viportlive.env
sudo docker build -t viportlive:current -f /opt/viportlive/src/deploy/shasta/Dockerfile /opt/viportlive/src
sudo git -C /opt/viportlive/src rev-parse HEAD | sudo tee /opt/viportlive/deploy/deployed-sha
sudo systemctl daemon-reload && sudo systemctl enable --now viportlive viportlive-update.timer
```

A new secret must also go to GitHub: `REFRESH_SECRET` to the push webhook to
`https://viportlive.com/api/refresh`, and `CHALLENGE_SECRET` to the repository secret of that name.
