# Development

## Setup

```bash
npm install              # also runs "prisma generate"
cp .env.example .env     # fill in a TEST bot token and a TEST server id
npm run db:deploy
npm run dev              # tsx watch: restarts on every change
```

Use a **separate test server and test bot** so experiments never touch the real community. A second Discord account (or a friend) helps for testing drops, duels and verification.

> **Windows note:** run commands from a terminal whose path starts with an **upper-case** drive letter (`C:\Users\…`). VS Code sometimes opens terminals as `c:\…`, which makes vitest load two copies of itself (`Cannot read properties of undefined (reading 'config')`). Fix: `cd C:\Users\...\discord-card-bot` in the terminal.

> **npm "allow-scripts" warning:** recent npm versions list packages with install scripts (`better-sqlite3`, `prisma`, `esbuild`). If npm blocks them on your machine, approve them as the warning explains; `better-sqlite3` needs its script to download/build its native binary.

## Quality checks

```bash
npm test             # vitest (64 tests: evaluator vs brute force, DB flows, economy, odds, CSV, Turnstile)
npm run typecheck
npm run lint
npm run render:sample   # writes tmp/*.png to look at the card art
```

Database tests create a temporary SQLite file from the real migrations (`tests/helpers/testDb.ts`), so they need no setup.

## Adding a command

1. Create or extend a file in `src/commands/`:
   ```ts
   export const pingCommand: Command = {
     name: 'ping',
     description: 'Check the bot is alive',
     category: 'info',
     options: [{ name: 'user', description: 'Someone to ping', type: 'user' }],
     async run(ctx) {
       const who = ctx.user('user') ?? ctx.member;
       await ctx.reply(`🏓 Pong, ${who}!`);
     },
   };
   ```
2. Add it to `ALL_COMMANDS` in `src/commands/index.ts`.
3. Restart. It works as `!ping` and `/ping`; slash commands re-register on startup.

Option types:

- `string` (with optional `choices`)
- `integer` (`min` / `max`)
- `user`
- `text` (the rest of the line)

Access levels:

- `access: 'moderator' | 'admin'` restricts who can run it.
- `slashOnly: true` for commands that open a modal.
- Throw `new UserError('message')` to show a friendly error.

Buttons/modals: use a customId like `myfeature:action:arg` and register a handler with `onComponent('myfeature', handler)` (see `registerGameComponents`).

## Adding a casino game

1. Pure rules in `src/games/logic.ts`, returning a `GameReward` (`points` or `instant`), with an `Rng` parameter.
2. Add a Monte Carlo test for its odds in `tests/logic.test.ts`. Aim for ~0.5 expected points per play so games stay balanced ([economy.md](economy.md)).
3. Add the command in `src/commands/games.ts`:
   ```
   assertCasinoChannel → consumePlay → play → rewardSpades → reply with rewardLine()
   ```

## Changing the database

Edit `prisma/schema.prisma` → `npm run db:migrate -- --name my_change` → commit the new folder in `prisma/migrations/`.

## Git

Suggested first commit (run it yourself):

```bash
git init
git add .
git commit -m "Card Casino bot: verification, registration, card game, leaderboards, docs"
```

`.gitignore` already excludes `.env`, `data/`, `dist/`, `node_modules/` and the generated Prisma client.
