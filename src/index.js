import 'dotenv/config';
import {
  ActivityType,
  Client,
  Collection,
  Events,
  GatewayIntentBits,
} from 'discord.js';
import { config, getMissingSetup } from './config.js';
import { commands } from './commands/index.js';
import { handleWlButton, handleWlModal } from './interactions/wl.js';
import { replyError } from './lib/replies.js';
import { startStatusUpdater } from './tasks/statusUpdater.js';

const nodeMajor = Number(process.versions.node.split('.')[0]);

if (nodeMajor < 18) {
  console.error(
    `[bot] Necesitas Node.js 18 o superior. Tienes la versión ${process.versions.node}.`,
  );
  process.exit(1);
}

const token = process.env.DISCORD_TOKEN;

if (!token) {
  console.error(
    '[bot] Falta DISCORD_TOKEN. Copia .env.example a .env y pega el token del bot.',
  );
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
});

client.commands = new Collection();

for (const command of commands) {
  client.commands.set(command.data.name, command);
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`[bot] Conectado como ${readyClient.user.tag}`);
  console.log(`[bot] Servidores: ${readyClient.guilds.cache.size}`);

  readyClient.user.setActivity(config.server.name, { type: ActivityType.Watching });

  const missing = getMissingSetup();
  if (missing.length) {
    console.warn('[setup] Faltan valores por configurar:');
    for (const item of missing) console.warn(`  - ${item}`);
    console.warn('[setup] Usa /configurar en Discord o edita config.json.');
  }

  startStatusUpdater(readyClient);
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (config.guildId && interaction.guildId && interaction.guildId !== config.guildId) {
      return replyError(interaction, '❌ Este bot está configurado para otro servidor.');
    }

    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) return;
      await command.execute(interaction, client);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith('wl:')) {
      await handleWlButton(interaction, client);
      return;
    }

    if (interaction.isModalSubmit() && interaction.customId.startsWith('wl:')) {
      await handleWlModal(interaction, client);
    }
  } catch (error) {
    console.error('[interaction] Error:', error);

    if (interaction.isRepliable()) {
      await replyError(
        interaction,
        '❌ Ha ocurrido un error inesperado. Inténtalo de nuevo o avisa al staff.',
      );
    }
  }
});

client.on(Events.Error, (error) => {
  console.error('[client] Error:', error);
});

process.on('unhandledRejection', (error) => {
  console.error('[process] Promesa rechazada sin manejar:', error);
});

process.on('uncaughtException', (error) => {
  console.error('[process] Excepción no capturada:', error);
});

function shutdown() {
  console.log('\n[bot] Cerrando...');
  client.destroy();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

client.login(token).catch((error) => {
  console.error('[bot] No se pudo iniciar sesión:', error.message);
  process.exit(1);
});
