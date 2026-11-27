# Configuration

Two places:

- **`.env`:** secrets and deployment settings (never commit it). Start from `.env.example`.
- **`config/game.yml`:** gameplay (channels, roles, every number). Safe to commit. Restart the bot after editing (`docker compose restart bot`).

Both are validated at startup; a typo stops the bot with a message saying which key is wrong.

## `.env`

| Key | Required | Default | Meaning |
|---|---|---|---|
| `DISCORD_TOKEN` | ✅ | | Bot token |
| `DISCORD_CLIENT_ID` | ✅ | | Application ID |
| `DISCORD_GUILD_ID` | ✅ | | Your server's ID. The bot only works in this server |
| `DATABASE_URL` | | `file:./data/bot.db` | SQLite file or `postgresql://…` (see [database.md](database.md)) |
| `VERIFICATION_PROVIDER` | | `captchabot` | `captchabot`, `turnstile` or `both` |
| `PUBLIC_URL` | for turnstile | | Public base URL of the verification page, no trailing `/` |
| `WEB_PORT` | | `3000` | Port of the verification page |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | for turnstile | | From Cloudflare → Turnstile |
| `AUTO_REGISTER_COMMANDS` | | `true` | Push slash commands to the server on startup |
| `GAME_CONFIG_PATH` | | `config/game.yml` | Alternate config file |
| `LOG_LEVEL` | | `info` | `debug` for more detail |
| `NODE_ENV` | | `development` | `production` → JSON logs |
| `CLOUDFLARE_TUNNEL_TOKEN` | | | Only for `docker compose --profile tunnel` |

## `config/game.yml`

Channels and roles accept a **name** (as shown in Discord, without `#`) or an **ID**. IDs are safer if you rename channels.

| Key | Default | Meaning |
|---|---|---|
| `prefix` | `!` | Prefix for text commands |
| `timezone` | `America/Sao_Paulo` | When "a day" and "a week" start for caps ([IANA names](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones)) |
| `channels.*` | verify, initial-rules, cards, memes, suggestions, casino, mod-log, hall-of-fame | Channel for each feature |
| `roles.*` | Verified, Player, Moderator | Role names or IDs |
| `announceRewardsIn` | `same` | Where card rewards are announced: `same` channel or the `cards` channel |
| `drops.*` | see [economy.md](economy.md#-drops-any-suit) | Automatic drops |
| `drops.claimEmoji` | 🃏 | Emoji to claim. Unicode or a custom emoji (`<:name:id>`) |
| `leaderboard.size` | 20 | Rows in the boards (max 25) |
| `leaderboard.minUniqueCards` | 5 | Cards needed to enter `!cards-table` (a hand needs 5) |
| `leaderboard.minAllTimeCards` | 5 | Cards needed to enter `!cards-alltime` (cards/variety) |
| `hearts.*` | see [economy.md](economy.md#-hearts-chat-activity) | Chat activity rewards. `channels: []` = all channels except `excludedChannels` |
| `diamonds.*` | see [economy.md](economy.md#-diamonds-memes) | Meme rewards (`approveEmoji` ♦️) |
| `clubs.*` | see [economy.md](economy.md#-clubs-suggestions-and-bug-reports) | Suggestion rewards (`approveEmoji` ♣️) |
| `spades.*` | see [economy.md](economy.md#-spades-casino-mini-games) | Casino games |
| `reset.adminOnly` | `false` | `true` = only Administrators can `!reset-cards` |

Each block has `enabled: true|false` to switch a feature off.

## Customising `!cards-rules`

- **Default text:** `config/cards-rules.md` (Markdown). `{placeholders}` are filled from `game.yml`, e.g. `{hearts.pointsPerCard}`, `{channels.memes}`, `{prefix}`, `{drops.claimEmoji}`. Any key path works.
- **Without touching files:** moderators use `/cards-rules-edit` (editor) or `!cards-rules-edit <text>`. That version is stored in the database and wins over the file. `!cards-rules-reset` goes back to the file.
