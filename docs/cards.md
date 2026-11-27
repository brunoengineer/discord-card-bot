# Cards and poker hands

## Numbering (used by `!give-card` and `!drop-card`)

| Rank | ♠ Spades | ♥ Hearts | ♦ Diamonds | ♣ Clubs |
|---|---|---|---|---|
| A | 1 | 14 | 27 | 40 |
| 2 | 2 | 15 | 28 | 41 |
| 3 | 3 | 16 | 29 | 42 |
| 4 | 4 | 17 | 30 | 43 |
| 5 | 5 | 18 | 31 | 44 |
| 6 | 6 | 19 | 32 | 45 |
| 7 | 7 | 20 | 33 | 46 |
| 8 | 8 | 21 | 34 | 47 |
| 9 | 9 | 22 | 35 | 48 |
| 10 | 10 | 23 | 36 | 49 |
| J | 11 | 24 | 37 | 50 |
| Q | 12 | 25 | 38 | 51 |
| K | 13 | 26 | 39 | 52 |

Formula: `id = suitIndex × 13 + rankIndex + 1` with suits ♠0 ♥1 ♦2 ♣3 and ranks A0 … K12.

Cards can also be typed by name:

- short: `34`, `8d`, `8♦`, `Q♥`, `qh`, `10c`
- long: `ace of spades`

## Poker hand ranking (best first)

| # | Hand | Example |
|---|---|---|
| 1 | **Royal Flush** | A♠ K♠ Q♠ J♠ 10♠ |
| 2 | Straight Flush | 9♥ 8♥ 7♥ 6♥ 5♥ |
| 3 | Four of a Kind | Q♣ Q♦ Q♥ Q♠ 2♣ |
| 4 | Full House | K♣ K♦ K♥ 7♠ 7♣ |
| 5 | Flush | A♥ 9♥ 7♥ 4♥ 2♥ |
| 6 | Straight | 10♣ 9♦ 8♥ 7♠ 6♣ (A-2-3-4-5 is the lowest straight) |
| 7 | Three of a Kind | J♣ J♦ J♥ 4♠ 2♣ |
| 8 | Two Pair | J♣ J♦ 4♥ 4♠ 2♣ |
| 9 | Pair | 9♣ 9♦ A♥ 4♠ 2♣ |
| 10 | High Card | A♣ J♦ 8♥ 4♠ 2♣ |

Inside a category the usual tie-breaks apply (higher ranks, then kickers).

## How "top 3 hands" are chosen

The bot looks at **all** your cards (any number from 5 to 52) and finds the best 5-card hands. Hands that differ **only by kickers** count once: with A♠ A♥ A♦ A♣ K Q J you see "Four of a Kind, Aces" once, not three times. So the top 3 shows three *different* hands.

Implementation: `src/poker/evaluator.ts`. It finds the best hand per category directly (instant even with 52 cards) and is checked against a brute-force search of every combination in `tests/evaluator.test.ts`.

## Season leaderboard ranking

1. Best hand (category, then ranks, then kickers)
2. More different cards
3. **Earlier time**: when the member reached that number of cards (shown with seconds)
