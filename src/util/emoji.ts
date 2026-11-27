/** Emoji comparison that tolerates variation selectors (♦ vs ♦️) and custom emoji formats. */

const strip = (s: string) => s.replace(/️|︎/g, '').trim();

/**
 * Does a reaction emoji match a configured value?
 * Configured value may be a unicode emoji ("♦️"), a custom emoji ("<:diamond:1234>"),
 * a custom emoji id ("1234") or a custom emoji name ("diamond").
 */
export function emojiMatches(emoji: { name: string | null; id: string | null }, configured: string): boolean {
  const custom = configured.match(/^<a?:(\w+):(\d+)>$/);
  if (custom) return emoji.id === custom[2];
  if (/^\d{17,20}$/.test(configured)) return emoji.id === configured;
  if (!emoji.name) return false;
  return strip(emoji.name) === strip(configured) || (!!emoji.id && emoji.name === configured);
}
