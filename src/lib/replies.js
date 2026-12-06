import { MessageFlags } from 'discord.js';

async function respond(interaction, content, ephemeral = true) {
  const payload = { content };
  if (ephemeral) payload.flags = MessageFlags.Ephemeral;

  try {
    if (interaction.deferred && !interaction.replied) {
      return await interaction.editReply({ content });
    }
    if (interaction.replied) {
      return await interaction.followUp(payload);
    }
    return await interaction.reply(payload);
  } catch (error) {
    console.warn('[reply] No se pudo responder a la interacción:', error.message);
    return null;
  }
}

export function replyError(interaction, content) {
  return respond(interaction, content, true);
}

export function replySuccess(interaction, content) {
  return respond(interaction, content, true);
}
