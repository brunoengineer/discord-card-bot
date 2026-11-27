import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { Client } from 'discord.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { member, setupTestDb } from './helpers/testDb.js';

// env() reads process.env once, so set it before the modules use it.
Object.assign(process.env, {
  DISCORD_TOKEN: 'x',
  DISCORD_CLIENT_ID: '123456789012345678',
  DISCORD_GUILD_ID: '123456789012345678',
  VERIFICATION_PROVIDER: 'turnstile',
  PUBLIC_URL: 'http://localhost',
  WEB_PORT: '0',
  TURNSTILE_SITE_KEY: 'site-key-123',
  TURNSTILE_SECRET_KEY: 'secret',
});

const { startVerificationServer } = await import('../src/verification/turnstile/server.js');
const { createVerificationLink } = await import('../src/verification/panel.js');
const { ensureMember } = await import('../src/cards/service.js');

let t: ReturnType<typeof setupTestDb>;
let server: Server;
let base: string;

beforeAll(async () => {
  t = setupTestDb();
  const fakeClient = { isReady: () => false } as unknown as Client;
  server = startVerificationServer(fakeClient);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  server?.close();
  await t.cleanup();
});

describe('Turnstile verification page', () => {
  it('rejects unknown links', async () => {
    const res = await fetch(`${base}/verify/does-not-exist`);
    expect(res.status).toBe(410);
  });

  it('shows the widget for a valid one-time link and rejects a missing answer', async () => {
    await ensureMember(member('42'));
    const link = await createVerificationLink('42');
    const token = link.split('/verify/')[1]!;
    const page = await fetch(`${base}/verify/${token}`);
    expect(page.status).toBe(200);
    const html = await page.text();
    expect(html).toContain('data-sitekey="site-key-123"');
    expect(page.headers.get('x-frame-options')).toBe('DENY');

    const post = await fetch(`${base}/verify/${token}`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: '',
    });
    expect(post.status).toBe(400);
  });

  it('expired links are refused', async () => {
    await ensureMember(member('43'));
    const link = await createVerificationLink('43');
    const token = link.split('/verify/')[1]!;
    await t.prisma.verificationToken.update({ where: { token }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await fetch(`${base}/verify/${token}`)).status).toBe(410);
  });

  it('health endpoint', async () => {
    expect(await (await fetch(`${base}/health`)).json()).toEqual({ ok: true, discord: false });
  });
});
