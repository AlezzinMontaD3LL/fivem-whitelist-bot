import {
  ActionRowBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';
import { config } from '../config.js';
import {
  applicationStatusLabel,
  buildApplicationEmbed,
  buildApplicationReceivedEmbed,
  buildApplicationRow,
  buildDmAcceptedEmbed,
  buildDmRejectedEmbed,
  COLORS,
} from '../lib/embeds.js';
import { buildLogEmbed, sendLog } from '../lib/logs.js';
import {
  checkRoleHierarchy,
  getWhitelistRole,
  hasStaffAccess,
  memberHasRole,
} from '../lib/permissions.js';
import { replyError } from '../lib/replies.js';
import { store } from '../lib/store.js';
import { formatDuration } from '../lib/time.js';

export async function handleWlButton(interaction) {
  if (!interaction.inGuild()) {
    return replyError(interaction, '❌ Este botón solo funciona dentro del servidor.');
  }

  const [, action, id] = interaction.customId.split(':');

  switch (action) {
    case 'apply':
      return openApplicationModal(interaction);
    case 'accept':
      return acceptApplication(interaction, id);
    case 'reject':
      return openRejectModal(interaction, id);
    default:
      return null;
  }
}

export async function handleWlModal(interaction) {
  if (!interaction.inGuild()) {
    return replyError(interaction, '❌ Este formulario solo funciona dentro del servidor.');
  }

  if (interaction.customId === 'wl:applymodal') {
    return submitApplication(interaction);
  }

  if (interaction.customId.startsWith('wl:rejectmodal:')) {
    return submitRejection(interaction, interaction.customId.split(':')[2]);
  }

  return null;
}

async function openApplicationModal(interaction) {
  const role = getWhitelistRole(interaction.guild, config);
  if (!role) {
    return replyError(
      interaction,
      '❌ La whitelist no está configurada. Avisa a un administrador.',
    );
  }

  if (memberHasRole(interaction.member, role.id)) {
    return replyError(interaction, '✅ Ya tienes la whitelist. ¡Nos vemos dentro!');
  }

  const pending = store.pendingFor(interaction.user.id);
  if (pending) {
    return replyError(
      interaction,
      `⏳ Ya tienes una solicitud pendiente (**${pending.id}**). Espera a que el staff la revise.`,
    );
  }

  const cooldownError = getCooldownError(interaction.user.id);
  if (cooldownError) return replyError(interaction, cooldownError);

  const modal = new ModalBuilder()
    .setCustomId('wl:applymodal')
    .setTitle('Solicitud de Whitelist')
    .addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('nombre')
          .setLabel('Nombre IC')
          .setPlaceholder('Ej: Juan Pérez')
          .setStyle(TextInputStyle.Short)
          .setMaxLength(40)
          .setRequired(true),
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('edad')
          .setLabel('Edad')
          .setPlaceholder('Ej: 18')
          .setStyle(TextInputStyle.Short)
          .setMaxLength(3)
          .setMinLength(1)
          .setRequired(true),
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('experiencia')
          .setLabel('Experiencia en rol')
          .setPlaceholder('Cuéntanos tu experiencia en otros servidores...')
          .setStyle(TextInputStyle.Paragraph)
          .setMaxLength(1000)
          .setRequired(true),
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('motivacion')
          .setLabel('¿Por qué quieres entrar?')
          .setPlaceholder('Cuéntanos qué te gustaría hacer en el servidor...')
          .setStyle(TextInputStyle.Paragraph)
          .setMaxLength(1000)
          .setRequired(true),
      ),
    );

  return interaction.showModal(modal);
}

async function submitApplication(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const guild = interaction.guild;
  const role = getWhitelistRole(guild, config);

  if (!role) {
    return interaction.editReply({
      content: '❌ La whitelist no está configurada. Avisa a un administrador.',
    });
  }

  if (memberHasRole(interaction.member, role.id)) {
    return interaction.editReply({ content: '✅ Ya tienes la whitelist.' });
  }

  const pending = store.pendingFor(interaction.user.id);
  if (pending) {
    return interaction.editReply({
      content: `⏳ Ya tienes una solicitud pendiente (**${pending.id}**).`,
    });
  }

  const cooldownError = getCooldownError(interaction.user.id);
  if (cooldownError) return interaction.editReply({ content: cooldownError });

  const applicationsChannel = await getTextChannel(guild, config.channels?.applications);
  if (!applicationsChannel) {
    return interaction.editReply({
      content:
        '❌ El canal de solicitudes no está configurado. Un administrador debe usar `/configurar canal_solicitudes:#canal`.',
    });
  }

  const permissions = applicationsChannel.permissionsFor(guild.members.me);
  if (!permissions?.has([PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
    return interaction.editReply({
      content: `❌ No tengo permisos para escribir en ${applicationsChannel}.`,
    });
  }

  const answers = {
    name: interaction.fields.getTextInputValue('nombre').trim(),
    age: interaction.fields.getTextInputValue('edad').trim(),
    experience: interaction.fields.getTextInputValue('experiencia').trim(),
    motivation: interaction.fields.getTextInputValue('motivacion').trim(),
  };

  const app = store.create({
    userId: interaction.user.id,
    userTag: interaction.user.username,
    answers,
  });

  let message = null;
  try {
    message = await applicationsChannel.send({
      embeds: [buildApplicationEmbed(app, interaction.user)],
      components: [buildApplicationRow(app)],
    });
  } catch (error) {
    store.remove(app.id);
    console.error('[wl] No se pudo enviar la solicitud:', error);
    return interaction.editReply({
      content: '❌ No pude enviar tu solicitud al staff. Inténtalo de nuevo en unos minutos.',
    });
  }

  store.update(app.id, {
    channelId: applicationsChannel.id,
    messageId: message.id,
  });

  await interaction.user
    .send({ embeds: [buildApplicationReceivedEmbed(app)] })
    .catch(() => null);

  await sendLog(
    guild,
    buildLogEmbed({
      title: '📥 Nueva solicitud de WL',
      color: COLORS.warning,
      description: `${interaction.user} envió la solicitud **${app.id}**.`,
      fields: [
        { name: 'Nombre IC', value: answers.name, inline: true },
        { name: 'Edad', value: answers.age, inline: true },
      ],
    }),
  );

  return interaction.editReply({
    content: `✅ Solicitud **${app.id}** enviada. El staff la revisará y te avisará por privado.`,
  });
}

async function acceptApplication(interaction, id) {
  if (!hasStaffAccess(interaction.member, config)) {
    return replyError(interaction, '❌ Solo el staff puede aceptar solicitudes.');
  }

  const app = store.get(id);
  if (!app) return replyError(interaction, '❌ Solicitud no encontrada.');
  if (app.status !== 'pending') {
    return replyError(
      interaction,
      `ℹ️ Esta solicitud ya está ${applicationStatusLabel(app.status)}.`,
    );
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const fresh = store.get(id);
  if (!fresh || fresh.status !== 'pending') {
    return interaction.editReply({
      content: `ℹ️ Esta solicitud ya fue procesada (${applicationStatusLabel(fresh?.status)}).`,
    });
  }

  const guild = interaction.guild;
  const role = getWhitelistRole(guild, config);
  if (!role) {
    return interaction.editReply({
      content: '❌ El rol de WL no está configurado. Usa `/configurar rol_wl:@rol`.',
    });
  }

  const member = await guild.members.fetch(app.userId).catch(() => null);
  if (!member) {
    store.update(app.id, {
      status: 'rejected',
      reviewedBy: interaction.user.id,
      reviewedAt: null,
      reason: 'El usuario salió del servidor.',
    });
    await updateApplicationMessage(interaction.client, app, interaction.message);
    return interaction.editReply({
      content: '❌ El usuario ya no está en el servidor. La solicitud se marcó como rechazada.',
    });
  }

  const hierarchyError = checkRoleHierarchy(guild, role);
  if (hierarchyError) return interaction.editReply({ content: hierarchyError });

  try {
    if (!member.roles.cache.has(role.id)) {
      await member.roles.add(
        role,
        `WL ${app.id} aprobada por ${interaction.user.username}`.slice(0, 500),
      );
    }
  } catch (error) {
    return interaction.editReply({
      content: `❌ No pude asignar el rol de WL: ${error.message}`,
    });
  }

  store.update(app.id, {
    status: 'accepted',
    reviewedBy: interaction.user.id,
    reviewedAt: new Date().toISOString(),
    reason: null,
  });

  await updateApplicationMessage(interaction.client, app, interaction.message);

  await member
    .send({ embeds: [buildDmAcceptedEmbed(app, role)] })
    .catch(() => null);

  await sendLog(
    guild,
    buildLogEmbed({
      title: '✅ WL aprobada',
      color: COLORS.success,
      description: `${member} recibió ${role}.`,
      fields: [
        { name: 'Solicitud', value: app.id, inline: true },
        { name: 'Staff', value: `${interaction.user}`, inline: true },
      ],
    }),
  );

  return interaction.editReply({ content: `✅ Whitelist aprobada para ${member}.` });
}

async function openRejectModal(interaction, id) {
  if (!hasStaffAccess(interaction.member, config)) {
    return replyError(interaction, '❌ Solo el staff puede rechazar solicitudes.');
  }

  const app = store.get(id);
  if (!app) return replyError(interaction, '❌ Solicitud no encontrada.');
  if (app.status !== 'pending') {
    return replyError(
      interaction,
      `ℹ️ Esta solicitud ya está ${applicationStatusLabel(app.status)}.`,
    );
  }

  const modal = new ModalBuilder()
    .setCustomId(`wl:rejectmodal:${id}`)
    .setTitle('Rechazar solicitud')
    .addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('motivo')
          .setLabel('Motivo del rechazo')
          .setPlaceholder('Ej: no cumple los requisitos mínimos...')
          .setStyle(TextInputStyle.Paragraph)
          .setMaxLength(500)
          .setRequired(false),
      ),
    );

  return interaction.showModal(modal);
}

async function submitRejection(interaction, id) {
  if (!hasStaffAccess(interaction.member, config)) {
    return replyError(interaction, '❌ Solo el staff puede rechazar solicitudes.');
  }

  const app = store.get(id);
  if (!app) return replyError(interaction, '❌ Solicitud no encontrada.');
  if (app.status !== 'pending') {
    return replyError(
      interaction,
      `ℹ️ Esta solicitud ya está ${applicationStatusLabel(app.status)}.`,
    );
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const fresh = store.get(id);
  if (!fresh || fresh.status !== 'pending') {
    return interaction.editReply({
      content: `ℹ️ Esta solicitud ya fue procesada (${applicationStatusLabel(fresh?.status)}).`,
    });
  }

  const reason =
    interaction.fields.getTextInputValue('motivo').trim() || 'Sin motivo especificado.';

  store.update(app.id, {
    status: 'rejected',
    reviewedBy: interaction.user.id,
    reviewedAt: new Date().toISOString(),
    reason,
  });

  await updateApplicationMessage(interaction.client, app);

  const guild = interaction.guild;
  const member = await guild.members.fetch(app.userId).catch(() => null);
  if (member) {
    await member
      .send({ embeds: [buildDmRejectedEmbed(app, reason)] })
      .catch(() => null);
  }

  await sendLog(
    guild,
    buildLogEmbed({
      title: '❌ WL rechazada',
      color: COLORS.danger,
      description: `Se rechazó la solicitud **${app.id}** de <@${app.userId}>.`,
      fields: [
        { name: 'Staff', value: `${interaction.user}`, inline: true },
        { name: 'Motivo', value: reason, inline: true },
      ],
    }),
  );

  return interaction.editReply({
    content: `❌ Solicitud **${app.id}** rechazada. El usuario ha sido avisado por privado.`,
  });
}

function getCooldownError(userId) {
  const cooldownHours = Number(config.wl?.cooldownHours ?? 0);
  if (cooldownHours <= 0) return null;

  const latest = store.latestFor(userId);
  if (latest?.status !== 'rejected' || !latest.reviewedAt) return null;

  const elapsed = Date.now() - new Date(latest.reviewedAt).getTime();
  const remaining = cooldownHours * 3_600_000 - elapsed;
  if (remaining <= 0) return null;

  return `⏳ Tu última solicitud fue rechazada. Podrás volver a solicitarla en **${formatDuration(remaining)}**.`;
}

async function getTextChannel(guild, channelId) {
  if (!channelId) return null;
  const channel = await guild.channels.fetch(channelId).catch(() => null);
  return channel?.isTextBased() ? channel : null;
}

async function updateApplicationMessage(client, app, knownMessage = null) {
  let message = knownMessage;

  if (!message) {
    if (!app.channelId || !app.messageId) return;
    const channel = await client.channels.fetch(app.channelId).catch(() => null);
    if (!channel?.isTextBased()) return;
    message = await channel.messages.fetch(app.messageId).catch(() => null);
  }

  if (!message) return;

  const user = await client.users.fetch(app.userId).catch(() => null);

  await message
    .edit({
      embeds: [buildApplicationEmbed(app, user)],
      components: [buildApplicationRow(app)],
    })
    .catch((error) => {
      console.warn('[wl] No se pudo editar el mensaje de solicitud:', error.message);
    });
}
