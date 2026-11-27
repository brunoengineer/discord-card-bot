# Server setup

## Automatic: `/setup-server` (admins)

Run `/setup-server` (or `/setup-server lock:no` to skip the lock step). It is safe to run again: it reuses what exists and never duplicates panels. It does five things:

1. **Roles:** creates `Verified`, `Player`, `Moderator` if they don't exist (names from `config/game.yml`).
2. **Channels:** creates any missing channels from `game.yml` in a **🃏 Card Casino** category: `#verify`, `#initial-rules`, `#cards`, `#memes`, `#suggestions`, `#casino`, `#mod-log`, `#hall-of-fame`.
3. **Channel permissions:**
   - `#verify`: visible to everyone, nobody can type, hidden again once you are Verified.
   - `#initial-rules`, `#hall-of-fame`: read-only.
   - `#mod-log`: only Moderators (+ admins) can see it.
4. **Lock** (`lock:yes`, default):
   - Removes **View Channels** from `@everyone` and gives it to `Verified` and `Moderator`. New members only see `#verify`; after verification everything unlocks.
   - Lists any channel that explicitly allows `@everyone` to view it (these stay visible before verification; fix them by hand if needed).
5. **Panels:** posts the verification panel in `#verify` and the **Register as Player** panel in `#initial-rules` (pinned).

The answer is a private report of everything it changed and any warnings (e.g. role order).

## Manual checklist (if you prefer to click)

| Step | Where |
|---|---|
| Create roles `Verified`, `Player`, `Moderator` | Server Settings → Roles |
| Bot role **above** Verified and Player | Server Settings → Roles (drag) |
| `@everyone` role: turn **off** View Channels | Server Settings → Roles → @everyone |
| `Verified` role: turn **on** View Channels, Send Messages, Read Message History, Add Reactions | Server Settings → Roles → Verified |
| `#verify`: @everyone **View** ✅, **Send** ❌; Verified **View** ❌ | Channel → Edit → Permissions |
| `#initial-rules`: @everyone **Send** ❌ | Channel → Edit → Permissions |
| `#mod-log`: @everyone **View** ❌, Verified **View** ❌, Moderator **View** ✅ | Channel → Edit → Permissions |
| Post panels | Run `/setup-server lock:no` once (only posts what's missing) |

## Who is a moderator?

A member is a moderator for the bot if they have **any** of these:

- the `Moderator` role (name or ID in `game.yml`)
- **Manage Server**
- **Administrator**

Moderator slash commands are hidden from regular members by default (they need **Manage Messages** to see them). To change who sees them: Server Settings → Integrations → *your bot* → choose roles per command. The bot always checks again when a command runs.

## Player role permissions (later)

Registering is optional and the Player role has no special permissions yet. Ideas:

- a `#players-lounge` channel visible only to Players
- prize draws limited to Players
- a coloured name

Give the role permissions in Server Settings → Roles → Player, or with channel permission overwrites.
