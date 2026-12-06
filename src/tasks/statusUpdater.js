import { config } from '../config.js';
import { buildStatusButtons, buildStatusEmbed } from '../lib/embeds.js';
import { getServerStatus } from '../lib/fivem.js';
import { store } from '../lib/store.js';

let intervalTimer = null;
let startupTimer = null;
let refreshPromise = null;
let ensurePromise = null;

function configuredChannelId() {
  return config.channels?.status || store.status.channelId || null;
}

async function updateOnlineSince(state) {
  if (state === 'online' && !store.status.onlineSince) {
    store.status.onlineSince = Date.now();
    store.saveStatus();
  } else if (state === 'offline' && store.status.onlineSince) {
    store.status.onlineSince = null;
    store.saveStatus();
  }
}

export function refreshStatus(client) {
  if (refreshPromise) return refreshPromise;

  refreshPromise = doRefresh(client).finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

async function doRefresh(client) {
  const channelId = configuredChannelId();
  if (!channelId || !store.status.messageId) return false;

  if (store.status.channelId && store.status.channelId !== channelId) {
    store.status.channelId = channelId;
    store.status.messageId = null;
    store.saveStatus();
    return false;
  }

  try {
    const channel = await client.channels.fetch(channelId).catch(() => null);
    if (!channel?.isTextBased()) return false;

    const message = await channel.messages
      .fetch(store.status.messageId)
      .catch(() => null);

    if (!message) {
      store.status.messageId = null;
      store.saveStatus();
      return false;
    }

    const status = await getServerStatus();
    await updateOnlineSince(status.state);

    await message.edit({
      embeds: [buildStatusEmbed(status, store.status.onlineSince)],
      components: buildStatusButtons(),
    });

    return true;
  } catch (error) {
    console.warn('[status] No se pudo actualizar el estado:', error.message);
    return false;
  }
}

export function ensureStatusMessage(client) {
  if (ensurePromise) return ensurePromise;

  ensurePromise = doEnsureStatusMessage(client).finally(() => {
    ensurePromise = null;
  });

  return ensurePromise;
}

async function doEnsureStatusMessage(client) {
  const channelId = config.channels?.status;
  if (!channelId) return false;

  if (store.status.channelId !== channelId) {
    store.status.channelId = channelId;
    store.status.messageId = null;
    store.saveStatus();
  }

  if (store.status.messageId) {
    const channel = await client.channels.fetch(channelId).catch(() => null);
    const message = channel?.isTextBased()
      ? await channel.messages.fetch(store.status.messageId).catch(() => null)
      : null;

    if (message) return true;

    store.status.messageId = null;
    store.saveStatus();
  }

  if (config.status?.autoPost === false) return false;

  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased()) {
    console.warn('[status] El canal de estado no existe o no es de texto.');
    return false;
  }

  const status = await getServerStatus();
  const onlineSince = status.state === 'online' ? Date.now() : null;

  const message = await channel
    .send({
      embeds: [buildStatusEmbed(status, onlineSince)],
      components: buildStatusButtons(),
    })
    .catch((error) => {
      console.warn('[status] No se pudo publicar el estado:', error.message);
      return null;
    });

  if (!message) return false;

  store.status.channelId = channel.id;
  store.status.messageId = message.id;
  store.status.onlineSince = onlineSince;
  store.saveStatus();

  console.log(`[status] Mensaje de estado publicado en #${channel.name}.`);
  return true;
}

export function startStatusUpdater(client) {
  stopStatusUpdater();

  const interval = Math.max(30_000, Number(config.status?.intervalMs) || 60_000);

  intervalTimer = setInterval(() => {
    refreshStatus(client)
      .then((updated) => {
        if (updated) return null;
        if (!config.channels?.status) return null;
        if (config.status?.autoPost === false) return null;
        return ensureStatusMessage(client);
      })
      .catch((error) => {
        console.warn('[status] Error en el actualizador:', error.message);
      });
  }, interval);

  startupTimer = setTimeout(() => {
    ensureStatusMessage(client)
      .then((created) => {
        if (!created) return null;
        return refreshStatus(client);
      })
      .catch((error) => {
        console.warn('[status] Error al preparar el estado:', error.message);
      });
  }, 4000);

  return interval;
}

export function stopStatusUpdater() {
  if (intervalTimer) clearInterval(intervalTimer);
  if (startupTimer) clearTimeout(startupTimer);
  intervalTimer = null;
  startupTimer = null;
}
