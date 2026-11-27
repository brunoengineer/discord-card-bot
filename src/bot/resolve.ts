import type { Guild, GuildBasedChannel, GuildMember, GuildTextBasedChannel, Role } from 'discord.js';
import type { MemberIdentity } from '../cards/service.js';

const snowflake = /^\d{17,20}$/;
const norm = (s: string) => s.trim().replace(/^#/, '').toLowerCase();

/** Finds a role by ID or name (case-insensitive). */
export function resolveRole(guild: Guild, ref: string): Role | undefined {
  if (snowflake.test(ref)) return guild.roles.cache.get(ref);
  return guild.roles.cache.find((r) => r.name.toLowerCase() === norm(ref));
}

/** Finds a channel by ID or name (case-insensitive, "#" optional). */
export function resolveChannel(guild: Guild, ref: string): GuildBasedChannel | undefined {
  if (snowflake.test(ref)) return guild.channels.cache.get(ref);
  return guild.channels.cache.find((c) => c.name.toLowerCase() === norm(ref));
}

export function resolveTextChannel(guild: Guild, ref: string): GuildTextBasedChannel | undefined {
  const ch = resolveChannel(guild, ref);
  return ch && ch.isTextBased() ? ch : undefined;
}

/** True if `channelId` is the channel referenced by `ref` (ID or name). */
export function channelMatches(guild: Guild, channelId: string, ref: string): boolean {
  if (snowflake.test(ref)) return ref === channelId;
  return resolveChannel(guild, ref)?.id === channelId;
}

export function channelInList(guild: Guild, channelId: string, refs: string[]): boolean {
  return refs.some((r) => channelMatches(guild, channelId, r));
}

/**
 * Resolves a member from a mention, ID, username or display name.
 * Exact matches win over partial ones.
 */
export async function resolveMember(guild: Guild, query: string): Promise<GuildMember | undefined> {
  const q = query.trim();
  if (!q) return undefined;
  const mention = q.match(/^<@!?(\d{17,20})>$/);
  const id = mention?.[1] ?? (snowflake.test(q) ? q : undefined);
  if (id) return guild.members.fetch(id).catch(() => undefined);

  const name = q.replace(/^@/, '').toLowerCase();
  const found = await guild.members.fetch({ query: name, limit: 10 }).catch(() => undefined);
  const pool = [...(found?.values() ?? []), ...guild.members.cache.values()];
  return (
    pool.find((m) => m.user.username.toLowerCase() === name) ??
    pool.find((m) => m.displayName.toLowerCase() === name) ??
    pool.find((m) => m.user.globalName?.toLowerCase() === name) ??
    pool.find((m) => m.displayName.toLowerCase().includes(name) || m.user.username.toLowerCase().includes(name))
  );
}

export function identity(member: GuildMember): MemberIdentity {
  return { id: member.id, username: member.user.username, displayName: member.displayName };
}
