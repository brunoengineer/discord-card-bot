# Hosting

A Discord bot is a **process that must run 24/7** (it keeps a connection open to Discord). The repo ships a `Dockerfile` and `docker-compose.yml`, so any machine with Docker can run it.

## Run with Docker

```bash
cp .env.example .env          # fill it in
docker compose up -d --build  # build and start in the background
docker compose logs -f bot    # watch the logs
```

What the compose file does:

- `restart: unless-stopped`: comes back after crashes and reboots.
- **Volume `bot-data`** keeps the SQLite database across rebuilds.
- `./config` is mounted read-only, so you can edit `game.yml` / `cards-rules.md` on the host and run `docker compose restart bot`.
- Port **3000** is only needed for the Turnstile verification page.
- Profiles:
  - `--profile tunnel` adds a Cloudflare Tunnel for the verification page.
  - `--profile postgres` adds a local PostgreSQL.

Database migrations run automatically when the container starts.

**Update to a new version:**

```bash
git pull
docker compose up -d --build
```

## Where to run it

| Option | Cost | Effort | Notes |
|---|---|---|---|
| **Company VM / server** | Company | Low (if Docker exists) | Best for data policies (emails stay in-house). Ask for: 1 vCPU, 1 GB RAM, 5 GB disk, Docker, outbound HTTPS |
| **Oracle Cloud Always Free** | Free | Medium | ARM VM with plenty of RAM; install Docker. Account verification needed |
| **Railway / Render / Fly.io** | ~US$5/month | Low | Deploy from GitHub with the Dockerfile. Attach a volume for SQLite, or use Postgres |
| **A home PC / Raspberry Pi** | Free | Low | Fine for testing. Goes offline when the PC sleeps |
| **VPS** (Hetzner, DigitalOcean, Contabo…) | US$4–6/month | Medium | Full control |

Resources: the bot uses ~150–250 MB RAM. Images are rendered on demand in well under a second.

## Without Docker (Linux VM)

```bash
# Node 24 LTS
npm ci
npm run build
npm run db:deploy
NODE_ENV=production node dist/index.js
```

Keep it running with **pm2** (`npm i -g pm2 && pm2 start dist/index.js --name cardbot && pm2 save && pm2 startup`) or a systemd unit:

```ini
# /etc/systemd/system/cardbot.service
[Unit]
Description=Card Casino Discord bot
After=network-online.target

[Service]
WorkingDirectory=/opt/discord-card-bot
EnvironmentFile=/opt/discord-card-bot/.env
Environment=NODE_ENV=production
ExecStartPre=/usr/bin/npx prisma migrate deploy
ExecStart=/usr/bin/node dist/index.js
Restart=always
User=cardbot

[Install]
WantedBy=multi-user.target
```

## Monitoring

- Logs: JSON lines in production (`docker compose logs bot`). `LOG_LEVEL=debug` for more.
- With Turnstile on: `GET /health` returns `{"ok":true,"discord":true}`. Point an uptime monitor (e.g. UptimeRobot, free) at it.
- `#mod-log` shows verifications, registrations, gifts, exports and resets.

## Security checklist

- Keep `.env` private. Rotate the bot token if it ever leaks (Developer Portal → Bot → Reset Token).
- Give the bot only the permissions in [discord-developer-setup.md](discord-developer-setup.md).
- Back up `data/bot.db` daily ([database.md](database.md#backups-sqlite)).
- Expose only port 3000, and only if you use the Turnstile page (better: Cloudflare Tunnel, no open ports at all).
