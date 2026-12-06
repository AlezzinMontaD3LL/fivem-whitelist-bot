import {
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { config } from '../config.js';
import {
  applicationStatusLabel,
  buildWlPanelEmbed,
  buildWlPanelRow,
  COLORS,
  truncate,
} from '../lib/embeds.js';
import { buildLogEmbed, sendLog } from '../lib/logs.js';
import { checkRoleHierarchy, getWhitelistRole, hasStaffAccess } from '../lib/permissions.js';
import { replyError } from '../lib/replies.js';
import { store } from '../lib/store.js';

export const data = new SlashCommandBuilder()
  .setName('wl')
  .setDescription('Sistema de whitelist del servidor')
  .setDMPermission(false)
  .addSubcommand((subcommand) =>
    subcommand
      .setName('panel')
      .setDescription('Publica el panel para solicitar la whitelist')
      .addChannelOption((option) =>
        option
          .setName('canal')
          .setDescription('Canal donde publicar el panel')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('dar')
      .setDescription('Entrega la whitelist a un usuario')
      .addUserOption((option) =>
        option.setName('usuario').setDescription('Usuario que recibirá la WL').setRequired(true),
      )
      .addStringOption((option) =>
        option.setName('motivo').setDescription('Motivo o nota interna').setMaxLength(300),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('quitar')
      .setDescription('Quita la whitelist a un usuario')
      .addUserOption((option) =>
        option.setName('usuario').setDescription('Usuario al que quitar la WL').setRequired(true),
      )
      .addStringOption((option) =>
        option.setName('motivo').setDescription('Motivo o nota interna').setMaxLength(300),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('estado')
      .setDescription('Consulta el estado de WL de un usuario')
      .addUserOption((option) =>
        option.setName('usuario').setDescription('Usuario a consultar').setRequired(true),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand.setName('lista').setDescription('Lista los usuarios que tienen la WL'),
  )
  .addSubcommand((subcommand) =>
    subcommand.setName('pendientes').setDescription('Muestra las solicitudes pendientes'),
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
    case 'panel':
      return handlePanel(interaction);
    case 'dar':
      return handleGive(interaction);
    case 'quitar':
      return handleRemove(interaction);
    case 'estado':
      return handleStatus(interaction);
    case 'lista':
      return handleList(interaction);
    case 'pendientes':
      return handlePending(interaction);
    default:
      return replyError(interaction, '❌ Subcomando desconocido.');
  }
}

async function handlePanel(interaction) {
  const channel = interaction.options.getChannel('canal') ?? interaction.channel;

  if (!channel?.isTextBased()) {
    return replyError(interaction, '❌ Necesito un canal de texto para publicar el panel.');
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const permissions = channel.permissionsFor(interaction.guild.members.me);
  if (!permissions?.has([PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
    return replyError(
      interaction,
      `❌ No tengo permisos para escribir embeds en ${channel}. Revisa los permisos del bot.`,
    );
  }

  await channel.send({
    embeds: [buildWlPanelEmbed()],
    components: [buildWlPanelRow()],
  });

  return interaction.editReply({
    content: `✅ Panel de WL publicado en ${channel}.`,
  });
}

async function handleGive(interaction) {
  const user = interaction.options.getUser('usuario', true);
  const reason = interaction.options.getString('motivo')?.trim() || null;

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (user.bot) {
    return replyError(interaction, '❌ No puedes dar la WL a un bot.');
  }

  const role = getWhitelistRole(interaction.guild, config);
  if (!role) {
    return replyError(
      interaction,
      '❌ El rol de WL no está configurado. Usa `/configurar rol_wl:@rol`.',
    );
  }

  const member = await interaction.guild.members.fetch(user.id).catch(() => null);
  if (!member) {
    return replyError(interaction, '❌ Ese usuario no está en el servidor.');
  }

  if (member.roles.cache.has(role.id)) {
    return replyError(interaction, `ℹ️ ${user} ya tiene la WL.`);
  }

  const hierarchyError = checkRoleHierarchy(interaction.guild, role);
  if (hierarchyError) return replyError(interaction, hierarchyError);

  try {
    await member.roles.add(
      role,
      truncate(`WL manual por ${interaction.user.username}${reason ? `: ${reason}` : ''}`, 500),
    );
  } catch (error) {
    return replyError(interaction, `❌ No pude asignar el rol: ${error.message}`);
  }

  const embed = new EmbedBuilder()
    .setColor(COLORS.success)
    .setTitle('✅ WL entregada')
    .setDescription(`${user} ahora tiene ${role}.`)
    .addFields(
      { name: '🛡️ Staff', value: `${interaction.user}`, inline: true },
      { name: '📝 Motivo', value: reason || 'No especificado', inline: true },
    )
    .setFooter({ text: config.brand.footer })
    .setTimestamp();

  await interaction.editReply({ embeds: [embed] });

  await member
    .send({
      embeds: [
        new EmbedBuilder()
          .setColor(COLORS.success)
          .setTitle('✅ Whitelist activada')
          .setDescription(
            `El staff de **${config.server.name}** te ha dado la whitelist.\nYa tienes acceso al servidor.`,
          )
          .addFields({
            name: '🎮 Cómo entrar',
            value: `\`\`\`\n${truncate(config.server.connectCommand, 200)}\n\`\`\``,
          })
          .setFooter({ text: config.brand.footer })
          .setTimestamp(),
      ],
    })
    .catch(() => null);

  await sendLog(
    interaction.guild,
    buildLogEmbed({
      title: '✅ WL entregada (manual)',
      color: COLORS.success,
      description: `${user} recibió ${role}.`,
      fields: [
        { name: 'Staff', value: `${interaction.user}`, inline: true },
        { name: 'Motivo', value: reason || 'No especificado', inline: true },
      ],
    }),
  );
}

async function handleRemove(interaction) {
  const user = interaction.options.getUser('usuario', true);
  const reason = interaction.options.getString('motivo')?.trim() || null;

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const role = getWhitelistRole(interaction.guild, config);
  if (!role) {
    return replyError(
      interaction,
      '❌ El rol de WL no está configurado. Usa `/configurar rol_wl:@rol`.',
    );
  }

  const member = await interaction.guild.members.fetch(user.id).catch(() => null);
  if (!member) {
    return replyError(interaction, '❌ Ese usuario no está en el servidor.');
  }

  if (!member.roles.cache.has(role.id)) {
    return replyError(interaction, `ℹ️ ${user} no tiene la WL.`);
  }

  const hierarchyError = checkRoleHierarchy(interaction.guild, role);
  if (hierarchyError) return replyError(interaction, hierarchyError);

  try {
    await member.roles.remove(
      role,
      truncate(`WL retirada por ${interaction.user.username}${reason ? `: ${reason}` : ''}`, 500),
    );
  } catch (error) {
    return replyError(interaction, `❌ No pude quitar el rol: ${error.message}`);
  }

  const embed = new EmbedBuilder()
    .setColor(COLORS.danger)
    .setTitle('🗑️ WL retirada')
    .setDescription(`${user} ya no tiene ${role}.`)
    .addFields(
      { name: '🛡️ Staff', value: `${interaction.user}`, inline: true },
      { name: '📝 Motivo', value: reason || 'No especificado', inline: true },
    )
    .setFooter({ text: config.brand.footer })
    .setTimestamp();

  await interaction.editReply({ embeds: [embed] });

  await member
    .send({
      embeds: [
        new EmbedBuilder()
          .setColor(COLORS.danger)
          .setTitle('❌ Whitelist retirada')
          .setDescription(
            `El staff de **${config.server.name}** te ha retirado la whitelist.`,
          )
          .addFields({ name: '📝 Motivo', value: reason || 'No especificado' })
          .setFooter({ text: config.brand.footer })
          .setTimestamp(),
      ],
    })
    .catch(() => null);

  await sendLog(
    interaction.guild,
    buildLogEmbed({
      title: '🗑️ WL retirada (manual)',
      color: COLORS.danger,
      description: `${user} perdió ${role}.`,
      fields: [
        { name: 'Staff', value: `${interaction.user}`, inline: true },
        { name: 'Motivo', value: reason || 'No especificado', inline: true },
      ],
    }),
  );
}

async function handleStatus(interaction) {
  const user = interaction.options.getUser('usuario', true);

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const role = getWhitelistRole(interaction.guild, config);
  const member = await interaction.guild.members.fetch(user.id).catch(() => null);
  const hasRole = Boolean(role && member?.roles.cache.has(role.id));
  const latest = store.latestFor(user.id);

  const embed = new EmbedBuilder()
    .setColor(hasRole ? COLORS.success : COLORS.neutral)
    .setTitle(`🔎 Estado de WL · ${user.username}`)
    .setThumbnail(user.displayAvatarURL({ size: 128 }))
    .addFields(
      {
        name: '🛡️ Rol de WL',
        value: !role ? '❌ Rol no configurado' : hasRole ? `✅ ${role}` : '❌ Sin WL',
        inline: true,
      },
      {
        name: '📋 Última solicitud',
        value: latest ? `\`${latest.id}\` · ${applicationStatusLabel(latest.status)}` : 'Sin solicitudes',
        inline: true,
      },
    )
    .setFooter({ text: config.brand.footer })
    .setTimestamp();

  if (latest) {
    const createdAt = Math.floor(new Date(latest.createdAt).getTime() / 1000);
    embed.addFields({ name: '📅 Fecha de la solicitud', value: `<t:${createdAt}:F>` });
  }

  if (!member) {
    embed.addFields({ name: '⚠️ Aviso', value: 'Ese usuario ya no está en el servidor.' });
  }

  return interaction.editReply({ embeds: [embed] });
}

async function handleList(interaction) {
  const role = getWhitelistRole(interaction.guild, config);
  if (!role) {
    return replyError(
      interaction,
      '❌ El rol de WL no está configurado. Usa `/configurar rol_wl:@rol`.',
    );
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const members = await interaction.guild.members
    .fetch({ role: role.id, limit: 1000 })
    .catch(() => null);

  if (!members) {
    return interaction.editReply({
      content: '❌ No pude obtener la lista de miembros. Revisa el intent **Server Members**.',
    });
  }

  const sorted = [...members.values()].sort(
    (a, b) => (a.joinedTimestamp ?? 0) - (b.joinedTimestamp ?? 0),
  );
  const shown = sorted.slice(0, 40).map((member) => `• ${member} · \`${member.user.username}\``);
  const extra = sorted.length > 40 ? `\n… y **${sorted.length - 40}** más.` : '';

  const embed = new EmbedBuilder()
    .setColor(COLORS.brand)
    .setTitle(`🛡️ Miembros con WL · ${sorted.length}`)
    .setDescription(
      sorted.length
        ? truncate(`${shown.join('\n')}${extra}`, 4096)
        : 'Todavía nadie tiene la whitelist. 😴',
    )
    .setFooter({ text: config.brand.footer })
    .setTimestamp();

  return interaction.editReply({ embeds: [embed] });
}

async function handlePending(interaction) {
  const pending = store.applications
    .filter((app) => app.status === 'pending')
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  const lines = pending.slice(0, 20).map((app) => {
    const link = app.channelId && app.messageId
      ? `[${app.id}](https://discord.com/channels/${interaction.guild.id}/${app.channelId}/${app.messageId})`
      : `\`${app.id}\``;
    const createdAt = Math.floor(new Date(app.createdAt).getTime() / 1000);
    return `• ${link} · <@${app.userId}> · <t:${createdAt}:R>`;
  });

  const extra = pending.length > 20 ? `\n… y **${pending.length - 20}** más.` : '';

  const embed = new EmbedBuilder()
    .setColor(pending.length ? COLORS.warning : COLORS.success)
    .setTitle(`📋 Solicitudes pendientes · ${pending.length}`)
    .setDescription(
      pending.length
        ? truncate(`${lines.join('\n')}${extra}`, 4096)
        : 'No hay solicitudes pendientes. 🎉',
    )
    .setFooter({ text: config.brand.footer })
    .setTimestamp();

  return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}
