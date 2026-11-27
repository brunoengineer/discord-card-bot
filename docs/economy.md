# Card economy and the math behind it

Every number below is in `config/game.yml`; restart the bot after changing it. `!economy-stats` shows real activity data to tune them.

## Two rules that shape everything

**1. Suit rewards give missing cards first.**

If rewards were fully random, collecting all 13 cards of a suit would take on average
13 × (1 + 1/2 + … + 1/13) = 13 × H₁₃ ≈ **41 rewards**: the *coupon collector problem*. The last few cards would take forever and players get frustrated.

So ♥ ♦ ♣ ♠ rewards always pick a card **you don't have yet** in that suit (while any remain). Completing a suit = exactly **13 rewards**. **Drops stay fully random**, so duplicates still happen; they are kept (`×2` badge) for future trading.

**2. Caps hold points instead of wasting them.**

When a daily/weekly cap is reached, your balance stays at one card's worth and is paid on the next day/week. Nothing is lost, but nobody can grind 10 cards in one night.

## 🎁 Drops (any suit)

| Setting | Default | Meaning |
|---|---|---|
| `drops.channels` | `[general]` | Where auto-drops happen |
| `minMessagesBetweenDrops` | 25 | Messages in the channel since the last drop |
| `cooldownMinutes` | 20 | Minimum time between drops |
| `chancePerMessage` | 0.15 | Chance per message once the above are met |
| `maxDropsPerHour` | 2 | Hard limit per channel |
| `expireMinutes` | 10 | Unclaimed drops expire |

After 25 messages and 20 minutes, a drop comes on average within 1/0.15 ≈ **7 more messages**. A busy channel (≈ 150 messages/hour) gets about **2 drops per hour** (the cap); a quiet channel gets them only when people talk.

## ♥ Hearts: chat activity

A **qualifying message** must:

- have ≥ 20 letters **and** ≥ 4 words (links, mentions and emoji don't count)
- not repeat one of your last 20 counted messages (case and punctuation are ignored)
- come ≥ 45 s after your last counted message (no spam bursts)

Points:

- Qualifying message = **1 pt**.
- Reaction **received** from another verified member = **0.5 pt** (max 3 per message).
- Reactions you *give* don't count: they are free to farm.

**`pointsPerCard: 30`, `maxCardsPerDay: 2`**

How to choose `pointsPerCard` (T):

```
days to finish the ♥ suit ≈ 13 × T ÷ (points per day)
```

| Member type | Points/day | Hearts/day (T=30) | Full ♥ suit |
|---|---|---|---|
| Very active (≈ 40 msgs + reactions) | ~50 | 1.7 (cap 2) | ~8 days |
| Active (≈ 25 msgs) | ~30 | 1 | ~13 days |
| Casual (≈ 8 msgs) | ~8 | 0.27 | ~7 weeks |

**Rule of thumb: T ≈ median daily points of active members**, which gives about 1 heart per active day. `!economy-stats` computes the median and p90 for you and suggests a value. Start with 30, check after two weeks, adjust.

## ♦ Diamonds: memes

- A moderator reacts **♦️** on a meme in `#memes` → **1 pt** to the author, once per message no matter how many mods react.
- If the meme already has **≥ 10 reactions** from distinct members when approved → **2 pts** (viral bonus).
- **`pointsPerCard: 3`, `maxCardsPerDay: 1`**

So about **3 approved memes = 1 diamond**, and the full ♦ suit ≈ 39 approved memes (≈ 2–3 months at 3–4 good memes a week). Reactions needed: 3 mod approvals per card, or 2 if one of them went viral.

Want it faster? Set `pointsPerCard: 2`. Want mods to approve less often? Raise `viralReactions`.

## ♣ Clubs: suggestions and bug reports

- A moderator reacts **♣️** in `#suggestions` → **a ♣ card right away**.
- `maxCardsPerWeek: 3`: approvals beyond that are held (⏳) and paid the next week.

The full ♣ suit takes ≥ 5 weeks for a very helpful member, which encourages quality over quantity.

## ♠ Spades: casino mini-games

- **`playsPerDay: 5`** (all games together), **`pointsPerCard: 4`**, **`maxCardsPerDay: 1`**

Expected points per play are about the same in every game, so no game is "the best one":

| Game | Expected pts / play |
|---|---|
| Roulette colour / odd-even / low-high | 18/37 × 1 ≈ 0.49 |
| Roulette single number | 1/37 × 4 ≈ 0.11 (high risk, high reward) |
| Slots | 0.417 × 1 + 0.023 × 2 + 0.0046 × 4 ≈ 0.48 |
| Blackjack | ≈ 0.43 × 1 + 0.048 × 1 extra ≈ 0.47 |
| Coin flip / high card | 0.5 |
| Rock-paper-scissors | 0.33 per round, ties replayed for free → ≈ 0.5 per counted play |

≈ 0.5 × 5 plays = **2.5 pts/day** → 1 spade every **~1.6 days** → full ♠ suit in **~3 weeks** of daily play.

**Play money only.** Nothing can be bought, sold or cashed out. That keeps the server within Discord's rules and outside gambling laws. Don't add paid chips.

## Summary at default settings

| Suit | Source | Rewards needed | Typical time to full suit |
|---|---|---|---|
| ♥ | Chat | 13 × 30 pts | 2 weeks (active member) |
| ♦ | Memes | 13 × 3 approvals | 2–3 months |
| ♣ | Suggestions | 13 approvals | ≥ 5 weeks |
| ♠ | Casino | 13 × 4 pts | ~3 weeks |
| any | Drops | luck and speed | — |

The full 52 takes a dedicated member **2–3 months**, which fits a season length of 2–3 months before `!reset-cards`.
