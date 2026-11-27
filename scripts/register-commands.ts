/**
 * Registers (or updates) the slash commands in your server without starting the bot:
 *   npm run register-commands
 * The bot also does this on startup when AUTO_REGISTER_COMMANDS=true.
 */
import { registerSlashCommands } from '../src/bot/client.js';
import { env } from '../src/config/env.js';
import { loadGameConfig } from '../src/config/game.js';

const e = env();
loadGameConfig(e.GAME_CONFIG_PATH);
const n = await registerSlashCommands(e.DISCORD_TOKEN, e.DISCORD_CLIENT_ID, e.DISCORD_GUILD_ID);
console.log(`Registered ${n} slash commands in guild ${e.DISCORD_GUILD_ID}.`);
