# Commands

Every command works with the `!` prefix **and** as a `/slash` command (with autocomplete). For `!` commands, members can be given as a **mention**, **ID**, **username** or **display name** (`!cards Lucky Player` works).

## Everyone

### `!cards [user]`
Shows the collection as an image:

- 52 cards in 4 suit rows; owned cards in colour, missing ones faded.
- `×N` badges on duplicates.
- The **top 3 poker hands** (gold glow on the best).
- Per-suit progress.

Works only in `#cards` (moderators can use it anywhere).

```
!cards
!cards @Ana
!cards ana_99
/cards user:@Ana
```

### `!cards-table` (aliases `!leaderboard`, `!top`)
Season top 20. Order:

1. **Best poker hand** (Royal Flush > Straight Flush > … > High Card, kickers count)
2. **Number of different cards**
3. **Who reached it first**

Each row shows the exact date and time (with seconds) in the viewer's time zone. Members need **at least 5 cards** to appear.

### `!cards-alltime [cards|variety|interactions]` (alias `!alltime`)
All-time top 20. **Never reset**, not even by `!reset-cards`. Every row shows all three numbers; the argument picks the sort:

- `cards` (default): total cards ever received, duplicates included.
- `variety`: different cards ever owned (x/52).
- `interactions`: qualifying messages + reactions received + drops claimed + memes approved + suggestions approved + games played.

### `!profile [user]`
Current season (cards, best hand), all-time breakdown, points towards the next ♥/♦/♠ card, casino plays left, and past Hall of Fame placements.

### `!hall-of-fame [season]` (alias `!hof`)
Without a number: the top 3 of the latest finished seasons. With a number: that season's full top 20.

### `!cards-rules`
How to earn cards. The text comes from `config/cards-rules.md` with live numbers from `game.yml`, or the moderators' custom version.

### `!card-list`
The numbering table: ♠ 1–13, ♥ 14–26, ♦ 27–39, ♣ 40–52 (A, 2 … 10, J, Q, K).

### `/register` · `!register <email>` · `/unregister`
Registers an email and gives the **Player** role. Optional.

- **Best:** the **Register as Player** button in `#initial-rules`, or `/register`, which opens a private form.
- `!register me@mail.com`: the bot **deletes the message immediately** and confirms by DM.
- `/unregister`: deletes the email and removes the role.

### Casino (`#casino` only, ♠ spades)

| Command | Win | Reward |
|---|---|---|
| `!roulette red\|black\|odd\|even\|low\|high` | 48.6% | 1 ♠ pt |
| `!roulette 0-36` | 2.7% | **full ♠ card** |
| `!slots` | pair 41.7% · triple 2.3% · ♠️♠️♠️ 0.46% | 1 pt · 2 pts · full card |
| `!blackjack` (buttons Hit/Stand) | ≈ 43% · natural ≈ 4.8% | 1 pt · 2 pts |
| `!rps rock\|paper\|scissors` | 33% (ties are free) | 1 pt |
| `!coinflip heads\|tails` | 50% | 1 pt |
| `!highcard` | 50% vs the bot | 1 pt |
| `!highcard @user` | duel: the other member accepts; both use a play | 1 pt to the winner |
| `!plays` | Plays left today and ♠ points | |

Defaults: 5 plays per day, 4 points = 1 spade, max 1 spade per day.

### `!help`
Lists the commands you can use (moderators also see moderator commands).

## Moderators

| Command | Example | Notes |
|---|---|---|
| `!give-card <user> [card]` | `!give-card @Ana` · `!give-card @Ana 34` · `!give-card @Ana Q♥` · `!give-card @Ana 10d` | No card = random. Logged in `#mod-log` |
| `!drop-card [card]` | `!drop-card` · `!drop-card AS` | Drops in the current channel; first 🃏 reaction wins; expires after 10 min |
| `/export-players [separator]` | `/export-players separator:semicolon` | CSV: discord_id, username, display_name, email, registered_at, season cards, best hand, all-time cards. `!export-players` only works inside `#mod-log`. Use `semicolon` for Excel in Portuguese/Spanish/French/German |
| `!reset-cards` | | **Ends the season for everyone**: saves the top 20 to the Hall of Fame, clears every collection, starts Season N+1. Shows a warning with a **Confirm** button only you can press (60 s) |
| `!reset-cards <user>` | `!reset-cards @Ana` | Clears only that member's season collection (no new season) |
| `!economy-stats [days]` | `!economy-stats 30` | Median/p90 daily ♥ points and suggested thresholds |
| `/cards-rules-edit` | | Opens an editor prefilled with the current text. `!cards-rules-edit <text>` also works. Placeholders like `{hearts.pointsPerCard}` are filled automatically |
| `!cards-rules-reset` | | Back to `config/cards-rules.md` |

**Approving memes and suggestions (no command):**

- Moderator reacts **♦️** on a message in `#memes` → the author gets ♦ points.
- Moderator reacts **♣️** in `#suggestions` → the author gets a ♣ card right away.
- The bot reacts ✅ (counted) or ⏳ (cap reached, paid later).

## Admins

| Command | Notes |
|---|---|
| `/setup-server [lock:yes\|no]` | See [server-setup.md](server-setup.md) |

`!reset-cards` can be limited to admins with `reset.adminOnly: true` in `game.yml`.
