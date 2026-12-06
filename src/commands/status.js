import {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { config, saveConfig } from '../config.js';
import { buildStatusButtons, buildStatusEmbed } from '../lib/embeds.js';
import { getServerStatus } from '../lib/fivem.js';
import { hasStaffAccess } from '../lib/permissions.js';
import { replyError } from '../lib/replies.js';
import { store } from '../lib/store.js';
import { refreshStatus } from '../tasks/statusUpdater.js';

export const data = new SlashCommandBuilder()
  .setName('status')
  .setDescription('Estado del servidor de FiveM')
  .setDMPermission(false)
  .addSubcommand((subcommand) =>
    subcommand
      .setName('publicar')
      .setDescription('Publica el embed de estado y lo mantiene actualizado')
      .addChannelOption((option) =>
        option
          .setName('canal')
          .setDescription('Canal donde publicar el estado')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand.setName('actualizar').setDescription('Fuerza una actualización del estado'),
  )
  .addSubcommand((subcommand) =>
    subcommand.setName('eliminar').setDescription('Elimina el mensaje de estado guardado'),
  );

export async function execute(interaction) {
  if (!interaction.inGuild()) {
    return replyError(interaction, '❌ Este comando solo funciona dentro de un servidor.');
  }

  if (!hasStaffAccess(interaction.member, config)) {
    return replyError(interaction, '❌ No tienes permisos para usar este comando.');
  }

  const subcommand = interaction.options.getSubcommand();

  switch (subcommand) {
    case 'publicar':
      return publishStatus(interaction);
    case 'actualizar':
      return updateStatus(interaction);
    case 'eliminar':
      return deleteStatus(interaction);
    default:
      return replyError(interaction, '❌ Subcomando desconocido.');
  }
}

async function publishStatus(interaction) {
  const channel = interaction.options.getChannel('canal') ?? interaction.channel;

  if (!channel?.isTextBased()) {
    return replyError(interaction, '❌ Necesito un canal de texto para publicar el estado.');
  }

  const permissions = channel.permissionsFor(interaction.guild.members.me);
  if (!permissions?.has([PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
    return replyError(
      interaction,
      `❌ No tengo permisos para escribir embeds en ${channel}. Revisa los permisos del bot.`,
    );
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const status = await getServerStatus();
  const onlineSince = status.state === 'online' ? Date.now() : null;

  const payload = {
    embeds: [buildStatusEmbed(status, onlineSince)],
    components: buildStatusButtons(),
  };

  let message = null;
  if (store.status.messageId && store.status.channelId === channel.id) {
    message = await channel.messages.fetch(store.status.messageId).catch(() => null);
  }

  if (message) {
    await message.edit(payload);
  } else {
    message = await channel.send(payload);
  }

  store.status.channelId = channel.id;
  store.status.messageId = message.id;
  store.status.onlineSince = onlineSince;
  store.saveStatus();

  config.channels.status = channel.id;
  config.status.autoPost = true;
  saveConfig();

  const seconds = Math.max(30, Math.round((Number(config.status.intervalMs) || 60000) / 1000));
  return interaction.editReply({
    content: `✅ Estado publicado en ${channel}. Se actualizará cada **${seconds}s**.`,
  });
}

async function updateStatus(interaction) {
  if (!store.status.messageId) {
    return replyError(
      interaction,
      '❌ No hay ningún mensaje de estado guardado. Usa `/status publicar` primero.',
    );
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const updated = await refreshStatus(interaction.client);
  if (!updated) {
    return interaction.editReply({
      content: '⚠️ No pude actualizar el estado. Revisa que el mensaje siga existiendo y que el bot tenga permisos.',
    });
  }

  return interaction.editReply({ content: '✅ Estado actualizado.' });
}

async function deleteStatus(interaction) {
  if (!store.status.messageId) {
    return replyError(interaction, 'ℹ️ No hay ningún mensaje de estado guardado.');
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const channel = store.status.channelId
    ? await interaction.client.channels.fetch(store.status.channelId).catch(() => null)
    : null;
  const message = channel?.isTextBased()
    ? await channel.messages.fetch(store.status.messageId).catch(() => null)
    : null;

  if (message) await message.delete().catch(() => null);

  store.status.channelId = null;
  store.status.messageId = null;
  store.status.onlineSince = null;
  store.saveStatus();

  config.status.autoPost = false;
  saveConfig();

  return interaction.editReply({
    content: '🗑️ Mensaje de estado eliminado. La publicación automática queda desactivada hasta que uses `/status publicar`.',
  });
}
