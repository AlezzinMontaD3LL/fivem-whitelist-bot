import { config } from '../config.js';

let lastGood = null;

const PARTIAL_GRACE_MS = 5 * 60 * 1000;

function fallback(state, error) {
  return {
    state,
    players: 0,
    maxPlayers: Number(config.server.maxClients ?? 0),
    hostname: config.server.name,
    updatedAt: Date.now(),
    error,
  };
}

function normalizeCfxCode(value) {
  const raw = String(value ?? '').trim();
  const match = raw.match(/(?:cfx\.re\/join\/|join\/)([a-z0-9]+)/i);
  return (match?.[1] ?? raw).replace(/\/+$/, '');
}

async function fetchServerData(code) {
  const endpoints = [
    `https://frontend.cfx-services.net/api/servers/single/${encodeURIComponent(code)}`,
    `https://servers-frontend.fivem.net/api/servers/single/${encodeURIComponent(code)}`,
  ];

  let lastError = null;

  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'FiveM-Whitelist-Bot/1.0',
        },
        signal: AbortSignal.timeout(7000),
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const payload = await response.json();
      const data = payload?.Data;
      if (!data) throw new Error('El servidor no aparece en la lista de FiveM');

      return data;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error('No se pudo consultar la API de FiveM');
}

export async function getServerStatus() {
  const code = normalizeCfxCode(config.server.cfxCode);

  if (!code) {
    return fallback('offline', 'No hay cfxCode configurado en config.json');
  }

  try {
    const data = await fetchServerData(code);

    const players = Number(data.clients ?? 0);
    const maxPlayers = Number(
      data.sv_maxclients ?? data.svMaxclients ?? config.server.maxClients ?? 0,
    );
    const hostname = String(data.hostname ?? config.server.name).replace(/\^[0-9]/g, '');

    lastGood = { players, maxPlayers, hostname, at: Date.now() };

    return {
      state: 'online',
      players,
      maxPlayers,
      hostname,
      updatedAt: Date.now(),
      error: null,
    };
  } catch (error) {
    if (lastGood && Date.now() - lastGood.at < PARTIAL_GRACE_MS) {
      return {
        state: 'partial',
        players: lastGood.players,
        maxPlayers: lastGood.maxPlayers,
        hostname: lastGood.hostname,
        updatedAt: Date.now(),
        error: error.message,
      };
    }

    return fallback('offline', error.message);
  }
}
