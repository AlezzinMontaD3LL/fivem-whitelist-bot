import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { config } from './config.js';
import { commands } from './commands/index.js';

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID;

if (!token || !clientId) {
  console.error(
    '[deploy] Faltan DISCORD_TOKEN o CLIENT_ID. Copia .env.example a .env y rellena los valores.',
  );
  process.exit(1);
}

const rest = new REST({ version: '10' }).setToken(token);
const body = commands.map((command) => command.data.toJSON());

try {
  if (config.guildId) {
    const data = await rest.put(
      Routes.applicationGuildCommands(clientId, config.guildId),
      { body },
    );
    console.log(
      `[deploy] ${data.length} comandos registrados en el servidor ${config.guildId}.`,
    );
  } else {
    const data = await rest.put(Routes.applicationCommands(clientId), { body });
    console.log(
      `[deploy] ${data.length} comandos registrados globalmente (pueden tardar hasta 1 hora en aparecer).`,
    );
    console.log('[deploy] Consejo: rellena "guildId" en config.json para que aparezcan al instante.');
  }
} catch (error) {
  console.error('[deploy] Error registrando los comandos:', error.message);
  process.exit(1);
}
