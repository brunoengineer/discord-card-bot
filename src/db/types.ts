/** Allowed values for string columns in prisma/schema.prisma. */

export const CARD_SOURCES = ['DROP', 'MOD_GIVE', 'HEARTS', 'DIAMONDS', 'CLUBS', 'SPADES'] as const;
export type CardSource = (typeof CARD_SOURCES)[number];

export type DropStatus = 'OPEN' | 'CLAIMED' | 'EXPIRED';
export type DropSpawner = 'AUTO' | 'MOD';

export type RewardKind = 'MEME' | 'SUGGESTION';

export const SOURCE_LABEL: Record<CardSource, string> = {
  DROP: 'card drop',
  MOD_GIVE: 'moderator gift',
  HEARTS: 'chat activity ♥',
  DIAMONDS: 'meme approved ♦',
  CLUBS: 'suggestion approved ♣',
  SPADES: 'casino games ♠',
};

/** Interaction counters on AllTimeStats (each also adds 1 to `interactions`). */
export type InteractionKind =
  | 'qualifyingMessages'
  | 'reactionsReceived'
  | 'dropsClaimed'
  | 'memesApproved'
  | 'suggestionsApproved'
  | 'gamesPlayed';
