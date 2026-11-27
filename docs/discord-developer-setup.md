# Discord developer setup

You do this once. It takes about 10 minutes.

## 1. Create the application and bot

1. Go to <https://discord.com/developers/applications> → **New Application** → give it a name (e.g. *Card Casino*).
2. **General Information:** copy the **Application ID** → `DISCORD_CLIENT_ID` in `.env`.
3. **Bot** tab:
   - **Reset Token** → copy it → `DISCORD_TOKEN` in `.env`. Never share it or commit it; if it leaks, reset it.
   - Under **Privileged Gateway Intents** turn on:
     - ✅ **Server Members Intent**: needed to see joins and the Verified role being added.
     - ✅ **Message Content Intent**: needed for `!commands` and for counting chat activity (♥).
   - Optionally turn off **Public Bot** so only you can invite it.

> Bots in fewer than 100 servers can use privileged intents without Discord's review.

## 2. Invite the bot

**OAuth2 → URL Generator:**

- Scopes: `bot`, `applications.commands`
- Bot permissions:

| Permission | Why |
|---|---|
| Manage Roles | Give Verified / Player roles, used by `/setup-server` |
| Manage Channels | `/setup-server` creates channels and sets permissions |
| View Channels, Send Messages, Embed Links, Attach Files, Read Message History | Normal operation, images |
| Add Reactions | Adds 🃏 to drops |
| Manage Messages | Deletes `!register` messages (email privacy), removes invalid reactions, pins the panel |
| Use External Emojis | Only if you configure custom emojis |

Open the generated URL, pick your server, authorize.

Alternatively give the bot **Administrator** while setting up, run `/setup-server`, then replace it with the list above.

## 3. Server ID

Discord → User Settings → Advanced → **Developer Mode** on. Right-click your server icon → **Copy Server ID** → `DISCORD_GUILD_ID`.

## 4. Role order (important)

Server Settings → Roles: drag the **bot's role above `Verified` and `Player`**. A bot can only give roles that are below its own. `/setup-server` warns you if this is wrong.

## 5. Start

```bash
npm run db:deploy
npm run dev
```

The log should show `Logged in as …` and `Registered N slash commands`. Slash commands are registered for your server only, so they appear instantly. If they don't, restart Discord (Ctrl+R).
