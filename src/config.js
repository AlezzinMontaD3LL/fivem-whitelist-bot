import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CONFIG_PATH = path.join(ROOT_DIR, 'config.json');

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  } catch (error) {
    console.error(`[config] No se pudo leer ${CONFIG_PATH}: ${error.message}`);
    console.error('[config] Copia config.example.json a config.json y rellena tus datos.');
    process.exit(1);
  }
}

export const config = readConfig();

export function saveConfig() {
  const tmpPath = `${CONFIG_PATH}.tmp`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  fs.renameSync(tmpPath, CONFIG_PATH);
}

export function getMissingSetup() {
  const missing = [];
  if (!config.guildId) missing.push('guildId (ID del servidor)');
  if (!config.roles?.whitelist) missing.push('roles.whitelist (rol de WL)');
  if (!config.channels?.applications) missing.push('channels.applications (canal de solicitudes)');
  if (!config.channels?.status) missing.push('channels.status (canal de estado)');
  if (!config.server?.cfxCode) missing.push('server.cfxCode (estado en vivo de FiveM)');
  return missing;
}
