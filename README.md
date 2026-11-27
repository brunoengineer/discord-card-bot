# 🃏 Card Casino Bot

A Discord bot for a casino-themed community:

- 🛡️ **Human verification:** new members see only `#verify` until they pass a captcha (Captcha.bot and/or our own Cloudflare Turnstile page), then every channel unlocks.
- 📝 **Player registration:** members can register an email in `#initial-rules` (button + private form) to get the **Player** role. Moderators export the username ↔ email list as **CSV**.
- 🎴 **52-card collection game:**
  - Random **card drops** in chat: the first member to react takes the card.
  - Cards are earned by chatting (♥), memes (♦), suggestions (♣) and casino mini-games (♠).
  - `!cards` shows a collection image with owned cards in colour, missing ones faded, and the **top 3 poker hands**.
- 🏆 **Leaderboards:**
  - Season board: best poker hand, then cards, ties to whoever got there first, with date/time.
  - **All-time** board: cards, variety or interactions.
  - **Hall of Fame** after each season reset.
- 🎰 **Mini-games:** roulette, slots, blackjack, rock-paper-scissors, coin flip, high-card duels. Daily limits, play money only.

Every command works as `!command` **and** `/command`.

![collection example](docs/img/collection-sample.png)

## Quick start (local, 5 minutes)

Requirements: **Node.js 22.12+** (24 recommended) and a Discord application (see [docs/discord-developer-setup.md](docs/discord-developer-setup.md)).

```bash
npm install                 # installs dependencies and generates the database client
cp .env.example .env        # then fill DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID
npm run db:deploy           # creates the SQLite database in ./data
npm run dev                 # starts the bot (auto-reloads on changes)
```

In Discord, as a server admin, run **`/setup-server`**. It creates the roles and channels, hides channels from unverified members and posts the verification and registration panels. Then read [docs/server-setup.md](docs/server-setup.md) and [docs/verification.md](docs/verification.md).

With Docker instead: `docker compose up -d --build` (see [docs/hosting.md](docs/hosting.md)).

## Commands

| Command | Who | What it does |
|---|---|---|
| `!cards [@user]` | everyone | Collection image + top 3 poker hands (in `#cards`) |
| `!cards-table` | everyone | Season top 20: best hand → cards → earliest, with timestamps (min. 5 cards) |
| `!cards-alltime [cards\|variety\|interactions]` | everyone | All-time top 20, never reset |
| `!profile [@user]` | everyone | Season + all-time stats, progress to next card |
| `!hall-of-fame [season]` | everyone | Past season winners |
| `!cards-rules` | everyone | How to earn cards (customizable) |
| `!card-list` | everyone | Card numbers 1–52 |
| `/register` · `/unregister` | everyone | Email → Player role / delete email |
| `!roulette` `!slots` `!blackjack` `!rps` `!coinflip` `!highcard [@user]` `!plays` | everyone | Casino games in `#casino` (♠ spades) |
| `!give-card @user [34 \| 8d \| Q♥]` | moderators | Give a random or specific card |
| `!drop-card [card]` | moderators | Drop a card here, first reaction wins |
| `/export-players` | moderators | CSV with username ↔ email |
| `!reset-cards [@user]` | moderators | New season (everyone) or reset one member, with confirmation |
| `!economy-stats` | moderators | Activity numbers to tune the economy |
| `/cards-rules-edit` · `!cards-rules-reset` | moderators | Customize the rules text |
| `/setup-server` | admins | Roles, channels, permissions, panels |

Full reference: [docs/commands.md](docs/commands.md).

## Documentation

| Guide | For |
|---|---|
| [Local testing](docs/local-testing.md) | Test everything on your PC in minutes (checklist) |
| [Discord developer setup](docs/discord-developer-setup.md) | Creating the bot, intents, invite link |
| [Server setup](docs/server-setup.md) | Roles, channels, permissions, panels |
| [Verification](docs/verification.md) | Captcha.bot, Turnstile, free alternatives |
| [Commands](docs/commands.md) | Every command with examples |
| [Card economy & math](docs/economy.md) | How cards are earned and how to tune the numbers |
| [Configuration](docs/configuration.md) | `.env` and `config/game.yml` reference |
| [Cards & poker hands](docs/cards.md) | 1–52 numbering, hand ranking |
| [Database](docs/database.md) | SQLite vs PostgreSQL, **what to ask the company**, privacy |
| [Hosting](docs/hosting.md) | Docker, hosting options, backups, updates |
| [Architecture](docs/architecture.md) | Code map and event flows |
| [Development](docs/development.md) | Running, testing, adding commands and games |
| [Ideas](docs/ideas.md) | More features for a casino server |

## Scripts

| Script | Does |
|---|---|
| `npm run dev` | Run with auto-reload |
| `npm run build` / `npm start` | Compile to `dist/` / run compiled |
| `npm test` | Unit + database tests (vitest) |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm run db:migrate` | Create a migration after changing `prisma/schema.prisma` |
| `npm run db:deploy` | Apply migrations (production) |
| `npm run db:studio` | Browse the database in the browser |
| `npm run register-commands` | Push slash commands without starting the bot |
| `npm run render:sample` | Write sample images to `./tmp` |
