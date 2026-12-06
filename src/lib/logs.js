import { EmbedBuilder } from 'discord.js';
import { config } from '../config.js';

export async function sendLog(guild, embed) {
  const channelId = config.channels?.logs;
  if (!channelId) return;

  try {
    const channel = await guild.channels.fetch(channelId);
    if (channel?.isTextBased()) {
      await channel.send({ embeds: [embed] });
    }
  } catch (error) {
    console.warn('[logs] No se pudo enviar el registro:', error.message);
  }
}

export function buildLogEmbed({ title, color, description, fields = [] }) {
  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setFooter({ text: config.brand.footer })
    .setTimestamp();

  if (description) embed.setDescription(description);
  if (fields.length) embed.addFields(fields);

  return embed;
}
