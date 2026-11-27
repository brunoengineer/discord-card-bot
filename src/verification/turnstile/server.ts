/**
 * Our own verification page (VERIFICATION_PROVIDER=turnstile|both).
 * GET  /verify/:token  -> page with the Cloudflare Turnstile widget
 * POST /verify/:token  -> checks the widget answer with Cloudflare, then gives the Verified role
 */
import type { Server } from 'node:http';
import type { Client } from 'discord.js';
import express, { type Request, type Response } from 'express';
import { resolveRole } from '../../bot/resolve.js';
import { env } from '../../config/env.js';
import { game } from '../../config/game.js';
import { db } from '../../db/prisma.js';
import { logger } from '../../util/logger.js';

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

function page(title: string, body: string, withWidget = false): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
${withWidget ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>' : ''}
<style>
  :root { color-scheme: dark; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; font-family: system-ui, "Segoe UI", sans-serif;
         background: radial-gradient(circle at 50% 40%, #17604a, #0d3b2e 55%, #061a13); color: #fff; }
  .card { width: min(420px, calc(100vw - 32px)); padding: 32px 28px; border-radius: 20px; background: rgba(0,0,0,.35);
          border: 1px solid rgba(242,193,78,.45); box-shadow: 0 20px 60px rgba(0,0,0,.45); text-align: center; }
  h1 { margin: 0 0 8px; font-size: 24px; color: #f2c14e; }
  p { color: #cfe8dc; line-height: 1.5; }
  button { margin-top: 18px; padding: 12px 22px; border: 0; border-radius: 12px; font-weight: 700; font-size: 16px;
           background: #f2c14e; color: #17181c; cursor: pointer; }
  .cf-turnstile { display: flex; justify-content: center; margin-top: 16px; }
</style>
</head>
<body><main class="card">${body}</main></body>
</html>`;
}

async function validToken(token: string) {
  const row = await db().verificationToken.findUnique({ where: { token } });
  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) return null;
  return row;
}

/** Tiny in-memory rate limiter per IP (enough for a single bot instance). */
const hits = new Map<string, number[]>();
function rateLimited(ip: string, limit = 30, windowMs = 10 * 60_000): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(ip, list);
  return list.length > limit;
}

export function startVerificationServer(client: Client): Server {
  const e = env();
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');
  app.use(express.urlencoded({ extended: false, limit: '10kb' }));
  app.use((req, res, next) => {
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const ip = (req.headers['cf-connecting-ip'] as string | undefined) ?? req.ip ?? 'unknown';
    if (rateLimited(ip)) {
      res.status(429).send(page('Slow down', '<h1>Too many attempts</h1><p>Please wait a few minutes and try again.</p>'));
      return;
    }
    next();
  });

  app.get('/health', (_req, res) => {
    res.json({ ok: true, discord: client.isReady() });
  });

  const expired = page(
    'Link expired',
    '<h1>Link expired</h1><p>This link was already used or is older than 15 minutes. Go back to Discord and click <b>Verify</b> again.</p>',
  );

  app.get('/verify/:token', async (req: Request<{ token: string }>, res: Response) => {
    const row = await validToken(req.params.token);
    if (!row) {
      res.status(410).send(expired);
      return;
    }
    res.send(
      page(
        'Verify you are human',
        `<h1>🛡️ Almost there</h1>
         <p>Complete the quick check below to unlock the server.</p>
         <form method="post">
           <div class="cf-turnstile" data-sitekey="${escapeHtml(e.TURNSTILE_SITE_KEY ?? '')}" data-theme="dark"></div>
           <button type="submit">Verify</button>
         </form>`,
        true,
      ),
    );
  });

  app.post('/verify/:token', async (req: Request<{ token: string }>, res: Response) => {
    const row = await validToken(req.params.token);
    if (!row) {
      res.status(410).send(expired);
      return;
    }
    const answer = typeof req.body?.['cf-turnstile-response'] === 'string' ? req.body['cf-turnstile-response'] : '';
    const ip = (req.headers['cf-connecting-ip'] as string | undefined) ?? req.ip;
    const ok = answer ? await checkTurnstile(answer, ip) : false;
    if (!ok) {
      res
        .status(400)
        .send(page('Try again', `<h1>Check failed</h1><p>The check did not pass. <a href="" style="color:#f2c14e">Try again</a>.</p>`));
      return;
    }

    // Mark the token as used first (atomic) so it can't be replayed.
    const used = await db().verificationToken.updateMany({
      where: { token: row.token, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (used.count !== 1) {
      res.status(410).send(expired);
      return;
    }

    try {
      const guild = await client.guilds.fetch(e.DISCORD_GUILD_ID);
      const member = await guild.members.fetch(row.memberId);
      const role = resolveRole(guild, game().roles.verified);
      if (!role) throw new Error(`Verified role "${game().roles.verified}" not found`);
      await member.roles.add(role, 'Passed Turnstile verification');
      // The guildMemberUpdate event then runs onVerified (welcome DM + mod-log).
      res.send(page('Verified', '<h1>✅ You are verified!</h1><p>All channels are now unlocked. You can close this tab and go back to Discord.</p>'));
    } catch (err) {
      logger.error({ err }, 'Could not give the Verified role');
      res
        .status(500)
        .send(page('Error', '<h1>Something went wrong</h1><p>Your check passed but the bot could not give you the role. Please contact a moderator.</p>'));
    }
  });

  const server = app.listen(e.WEB_PORT, () => logger.info(`Verification page listening on :${e.WEB_PORT} (${e.PUBLIC_URL})`));
  return server;
}

async function checkTurnstile(response: string, ip?: string): Promise<boolean> {
  try {
    const body = new URLSearchParams({ secret: env().TURNSTILE_SECRET_KEY ?? '', response });
    if (ip) body.set('remoteip', ip);
    const res = await fetch(SITEVERIFY, { method: 'POST', body, signal: AbortSignal.timeout(8000) });
    const data = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (!data.success) logger.info({ errors: data['error-codes'] }, 'Turnstile check failed');
    return data.success === true;
  } catch (err) {
    logger.error({ err }, 'Turnstile siteverify request failed');
    return false;
  }
}
