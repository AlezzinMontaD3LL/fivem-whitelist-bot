import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';
import { config } from '../config.js';
import { formatDuration, getNextRestart } from './time.js';

export const COLORS = {
  brand: parseColor(config.brand?.color, 0x8b5cf6),
  success: 0x22c55e,
  warning: 0xf59e0b,
  danger: 0xef4444,
  neutral: 0x2b2d31,
};

export const STATUS_STYLES = {
  online: { emoji: '🟢', label: 'Online', color: 0x0ba70b },
  partial: { emoji: '🟡', label: 'Partial', color: 0xfff100 },
  offline: { emoji: '🔴', label: 'Offline', color: 0xa70b28 },
};

const APPLICATION_STYLES = {
  pending: { label: '🟡 Pendiente', color: COLORS.warning },
  accepted: { label: '🟢 Aceptada', color: COLORS.success },
  rejected: { label: '🔴 Rechazada', color: COLORS.danger },
};

function parseColor(value, fallback) {
  const hex = String(value ?? '').replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(hex)) return fallback;
  return Number.parseInt(hex, 16);
}

export function truncate(value, max = 1024) {
  const text = String(value ?? '').trim() || '—';
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function isHttpUrl(value) {
  try {
    const url = new URL(String(value));
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function applicationStatusLabel(status) {
  return APPLICATION_STYLES[status]?.label ?? status;
}

export function buildWlPanelEmbed() {
  const requirements = (config.wl?.requirements ?? [])
    .map((requirement) => `> • ${requirement}`)
    .join('\n') || '> • Sin requisitos configurados.';

  const embed = new EmbedBuilder()
    .setColor(COLORS.brand)
    .setTitle('🏁 Solicitud de Whitelist')
    .setDescription(
      [
        `> ¿Quieres formar parte de **${config.server.name}**?`,
        '> Completa el formulario y el staff revisará tu solicitud.',
      ].join('\n'),
    )
    .addFields(
      { name: '📌 Requisitos', value: truncate(requirements) },
      {
        name: '📝 Cómo solicitarlo',
        value: [
          '> **1.** Pulsa el botón **Solicitar WL**.',
          '> **2.** Rellena el formulario con sinceridad.',
          '> **3.** Espera la respuesta del staff por privado.',
        ].join('\n'),
      },
      {
        name: '⏳ Tiempo de revisión',
        value: '> Normalmente **menos de 24 horas**.',
      },
    )
    .setFooter({ text: config.brand.footer })
    .setTimestamp();

  if (isHttpUrl(config.server.image)) embed.setImage(config.server.image);
  if (isHttpUrl(config.server.thumbnail)) {
    embed.setThumbnail(config.server.thumbnail);
    embed.setAuthor({
      name: `${config.server.name} · Whitelist`,
      iconURL: config.server.thumbnail,
    });
  } else {
    embed.setAuthor({ name: `${config.server.name} · Whitelist` });
  }

  return embed;
}

export function buildWlPanelRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('wl:apply')
      .setLabel('Solicitar WL')
      .setEmoji('📝')
      .setStyle(ButtonStyle.Primary),
  );
}

export function buildApplicationEmbed(app, user = null) {
  const style = APPLICATION_STYLES[app.status] ?? APPLICATION_STYLES.pending;
  const createdAt = new Date(app.createdAt);
  const timestamp = Math.floor(createdAt.getTime() / 1000);

  const embed = new EmbedBuilder()
    .setColor(style.color)
    .setAuthor({ name: `Solicitud de whitelist · ${app.id}` })
    .setTitle(`${style.label} · ${truncate(app.answers?.name, 200)}`)
    .setDescription(
      [`👤 <@${app.userId}> · \`${app.userTag ?? 'usuario'}\``, `📅 <t:${timestamp}:F>`].join('\n'),
    )
    .addFields(
      { name: '🧑 Nombre IC', value: truncate(app.answers?.name, 256), inline: true },
      { name: '🎂 Edad', value: truncate(app.answers?.age, 16), inline: true },
      { name: '🎭 Experiencia en rol', value: truncate(app.answers?.experience) },
      { name: '💬 Motivación', value: truncate(app.answers?.motivation) },
    )
    .setFooter({ text: `${config.brand.footer} · ${app.id}` })
    .setTimestamp(createdAt);

  if (user && typeof user.displayAvatarURL === 'function') {
    embed.setThumbnail(user.displayAvatarURL({ size: 128 }));
  }

  if (app.status !== 'pending') {
    embed.addFields({
      name: '🛡️ Revisada por',
      value: app.reviewedBy ? `<@${app.reviewedBy}>` : '—',
      inline: true,
    });
    if (app.reason) {
      embed.addFields({ name: '📝 Motivo', value: truncate(app.reason) });
    }
  }

  return embed;
}

export function buildApplicationRow(app) {
  const pending = app.status === 'pending';

  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`wl:accept:${app.id}`)
      .setLabel('Aceptar')
      .setEmoji('✅')
      .setStyle(ButtonStyle.Success)
      .setDisabled(!pending),
    new ButtonBuilder()
      .setCustomId(`wl:reject:${app.id}`)
      .setLabel('Rechazar')
      .setEmoji('❌')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(!pending),
  );
}

export function buildStatusEmbed(status, onlineSince = null) {
  const style = STATUS_STYLES[status.state] ?? STATUS_STYLES.offline;
  const maxPlayers = status.maxPlayers || Number(config.server.maxClients ?? 0);
  const players = `${status.players ?? 0}/${maxPlayers || '—'}`;
  const restart = getNextRestart(config.server.restarts, config.server.timezone);
  const uptime = onlineSince && status.state !== 'offline'
    ? `≈ ${formatDuration(Date.now() - onlineSince)}`
    : '—';
  const connect = String(config.server.connectCommand || 'connect ...').trim();

  const embed = new EmbedBuilder()
    .setColor(style.color)
    .setTitle(config.server.name)
    .setDescription(truncate(`> ${config.server.description || 'Bienvenido al servidor.'}`, 4096))
    .addFields(
      { name: '> STATUS', value: `\`\`\`\n${style.emoji} ${style.label}\n\`\`\``, inline: true },
      { name: '> PLAYERS', value: `\`\`\`\n${players}\n\`\`\``, inline: true },
      { name: '> F8 CONNECT COMMAND', value: `\`\`\`\n${truncate(connect, 200)}\n\`\`\`` },
      {
        name: '> NEXT RESTART',
        value: `\`\`\`\n${restart ? restart.label : '—'}\n\`\`\``,
        inline: true,
      },
      { name: '> UPTIME', value: `\`\`\`\n${uptime}\n\`\`\``, inline: true },
    )
    .setFooter({ text: config.brand.footer })
    .setTimestamp(new Date(status.updatedAt ?? Date.now()));

  if (isHttpUrl(config.server.browserUrl)) embed.setURL(config.server.browserUrl);
  if (isHttpUrl(config.server.image)) embed.setImage(config.server.image);
  if (isHttpUrl(config.server.thumbnail)) embed.setThumbnail(config.server.thumbnail);

  return embed;
}

export function buildStatusButtons() {
  const buttons = [];

  if (isHttpUrl(config.server.joinUrl)) {
    buttons.push(
      new ButtonBuilder()
        .setLabel('Conectar')
        .setEmoji('🎮')
        .setStyle(ButtonStyle.Link)
        .setURL(config.server.joinUrl),
    );
  }

  if (isHttpUrl(config.discord?.inviteUrl)) {
    buttons.push(
      new ButtonBuilder()
        .setLabel('Discord')
        .setEmoji('💬')
        .setStyle(ButtonStyle.Link)
        .setURL(config.discord.inviteUrl),
    );
  }

  if (!buttons.length) return [];
  return [new ActionRowBuilder().addComponents(...buttons.slice(0, 5))];
}

export function buildApplicationReceivedEmbed(app) {
  return new EmbedBuilder()
    .setColor(COLORS.warning)
    .setTitle('📨 Solicitud recibida')
    .setDescription(
      [
        `Tu solicitud **${app.id}** ha sido enviada al staff de **${config.server.name}**.`,
        '',
        '> Te avisaremos por privado cuando sea revisada.',
        '> Mientras tanto, puedes seguir disfrutando del Discord.',
      ].join('\n'),
    )
    .setFooter({ text: config.brand.footer })
    .setTimestamp();
}

export function buildDmAcceptedEmbed(app, role) {
  return new EmbedBuilder()
    .setColor(COLORS.success)
    .setTitle('✅ ¡Whitelist aprobada!')
    .setDescription(
      [
        `Tu solicitud **${app.id}** ha sido **aprobada**.`,
        `Ya tienes el rol ${role} en **${config.server.name}**.`,
      ].join('\n'),
    )
    .addFields(
      {
        name: '🎮 Cómo entrar',
        value: `\`\`\`\n${truncate(config.server.connectCommand, 200)}\n\`\`\``,
      },
      { name: '🔗 Enlace directo', value: config.server.joinUrl || '—' },
    )
    .setFooter({ text: config.brand.footer })
    .setTimestamp();
}

export function buildDmRejectedEmbed(app, reason) {
  const cooldown = Number(config.wl?.cooldownHours ?? 0);
  return new EmbedBuilder()
    .setColor(COLORS.danger)
    .setTitle('❌ Solicitud de whitelist')
    .setDescription(
      [
        `Tu solicitud **${app.id}** no ha sido aceptada esta vez.`,
        '',
        `**Motivo:** ${truncate(reason, 900)}`,
      ].join('\n'),
    )
    .addFields({
      name: '🔁 Puedes volver a intentarlo',
      value: cooldown > 0 ? `En **${cooldown} horas**.` : 'Cuando quieras.',
    })
    .setFooter({ text: config.brand.footer })
    .setTimestamp();
}
