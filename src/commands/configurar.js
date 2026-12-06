import {
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { config, saveConfig } from '../config.js';
import { COLORS } from '../lib/embeds.js';
import { checkRoleHierarchy } from '../lib/permissions.js';
import { store } from '../lib/store.js';

export const data = new SlashCommandBuilder()
  .setName('configurar')
  .setDescription('Configura los roles y canales del bot (solo administradores)')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .setDMPermission(false)
  .addRoleOption((option) =>
    option.setName('rol_wl').setDescription('Rol que se entrega al aprobar la whitelist'),
  )
  .addRoleOption((option) =>
    option.setName('rol_staff').setDescription('Rol que puede revisar solicitudes y usar /wl'),
  )
  .addChannelOption((option) =>
    option
      .setName('canal_solicitudes')
      .setDescription('Canal donde llegarán las solicitudes')
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement),
  )
  .addChannelOption((option) =>
    option
      .setName('canal_logs')
      .setDescription('Canal donde se registrarán las acciones de WL')
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement),
  )
  .addChannelOption((option) =>
    option
      .setName('canal_status')
      .setDescription('Canal donde se publicará el estado del servidor')
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement),
  );

export async function execute(interaction) {
  const roleWl = interaction.options.getRole('rol_wl');
  const roleStaff = interaction.options.getRole('rol_staff');
  const applicationsChannel = interaction.options.getChannel('canal_solicitudes');
  const logsChannel = interaction.options.getChannel('canal_logs');
  const statusChannel = interaction.options.getChannel('canal_status');

  const changes = [];

  if (roleWl) {
    config.roles.whitelist = roleWl.id;
    changes.push(`✅ **Rol WL:** ${roleWl}`);
  }

  if (roleStaff) {
    config.roles.staff = roleStaff.id;
    changes.push(`✅ **Rol staff:** ${roleStaff}`);
  }

  if (applicationsChannel) {
    config.channels.applications = applicationsChannel.id;
    changes.push(`✅ **Canal de solicitudes:** ${applicationsChannel}`);
  }

  if (logsChannel) {
    config.channels.logs = logsChannel.id;
    changes.push(`✅ **Canal de logs:** ${logsChannel}`);
  }

  if (statusChannel) {
    if (config.channels.status !== statusChannel.id) {
      config.channels.status = statusChannel.id;
      store.status.channelId = null;
      store.status.messageId = null;
      store.saveStatus();
    }
    changes.push(`✅ **Canal de estado:** ${statusChannel}`);
  }

  if (changes.length) saveConfig();

  const embed = new EmbedBuilder()
    .setColor(COLORS.brand)
    .setTitle('⚙️ Configuración del bot')
    .setDescription(
      changes.length
        ? changes.join('\n')
        : 'No has cambiado nada. Estos son los valores actuales:',
    )
    .addFields(
      {
        name: 'Rol de WL',
        value: config.roles.whitelist ? `<@&${config.roles.whitelist}>` : '❌ Sin configurar',
        inline: true,
      },
      {
        name: 'Rol de staff',
        value: config.roles.staff ? `<@&${config.roles.staff}>` : '❌ Sin configurar',
        inline: true,
      },
      {
        name: 'Canal de solicitudes',
        value: config.channels.applications ? `<#${config.channels.applications}>` : '❌ Sin configurar',
        inline: true,
      },
      {
        name: 'Canal de logs',
        value: config.channels.logs ? `<#${config.channels.logs}>` : '❌ Sin configurar',
        inline: true,
      },
      {
        name: 'Canal de estado',
        value: config.channels.status ? `<#${config.channels.status}>` : '❌ Sin configurar',
        inline: true,
      },
    )
    .setFooter({
      text: 'Guarda en config.json · Edita ese archivo para IP, cfxCode y reinicios',
    })
    .setTimestamp();

  if (statusChannel && changes.length) {
    embed.addFields({
      name: 'ℹ️ Siguiente paso',
      value: 'Ejecuta `/status publicar` en el canal de estado para crear el mensaje.',
    });
  }

  const checks = [];
  if (roleWl) {
    const hierarchyError = checkRoleHierarchy(interaction.guild, roleWl);
    if (hierarchyError) checks.push(hierarchyError.replace(/^❌\s*/, ''));
  }

  const checkChannel = (channel, label) => {
    if (!channel) return;
    const me = interaction.guild.members.me;
    if (!me) {
      checks.push('No pude comprobar los permisos del bot.');
      return;
    }
    const permissions = channel.permissionsFor(me);
    if (!permissions?.has([PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
      checks.push(`No puedo escribir embeds en ${label} (${channel}).`);
    }
  };

  checkChannel(applicationsChannel, 'el canal de solicitudes');
  checkChannel(logsChannel, 'el canal de logs');
  checkChannel(statusChannel, 'el canal de estado');

  if (checks.length) {
    embed.addFields({ name: '⚠️ Comprobaciones', value: checks.join('\n') });
  }

  return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}
