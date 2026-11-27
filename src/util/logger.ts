import pino from 'pino';

const level = process.env.LOG_LEVEL ?? 'info';
// Pretty, coloured logs for local development; plain JSON lines in production (Docker, log tools).
const pretty = process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test' && process.stdout.isTTY;

export const logger = pino({
  level,
  ...(pretty
    ? { transport: { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:HH:MM:ss' } } }
    : {}),
});
