import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../config.js';

const DATA_DIR = path.join(ROOT_DIR, 'data');
const APPLICATIONS_PATH = path.join(DATA_DIR, 'applications.json');
const STATUS_PATH = path.join(DATA_DIR, 'status.json');

function ensureDataDir() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    if (fs.existsSync(file)) {
      console.warn(`[store] No se pudo leer ${file}: ${error.message}`);
    }
    return fallback;
  }
}

function writeJson(file, value) {
  ensureDataDir();
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

const savedStatus = readJson(STATUS_PATH, {});
const applications = readJson(APPLICATIONS_PATH, []);

export const store = {
  applications,

  status: {
    channelId: savedStatus.channelId ?? null,
    messageId: savedStatus.messageId ?? null,
    onlineSince: savedStatus.onlineSince ?? null,
  },

  saveApplications() {
    writeJson(APPLICATIONS_PATH, this.applications);
  },

  saveStatus() {
    writeJson(STATUS_PATH, this.status);
  },

  nextId() {
    const max = this.applications.reduce((highest, app) => {
      const number = Number.parseInt(String(app.id).split('-')[1], 10);
      return Number.isFinite(number) ? Math.max(highest, number) : highest;
    }, 0);
    return `WL-${String(max + 1).padStart(4, '0')}`;
  },

  get(id) {
    return this.applications.find((app) => app.id === id) ?? null;
  },

  pendingFor(userId) {
    return this.applications.find((app) => app.userId === userId && app.status === 'pending') ?? null;
  },

  latestFor(userId) {
    return [...this.applications].reverse().find((app) => app.userId === userId) ?? null;
  },

  create(data) {
    const app = {
      ...data,
      id: this.nextId(),
      status: 'pending',
      createdAt: new Date().toISOString(),
      reviewedBy: null,
      reviewedAt: null,
      reason: null,
      channelId: null,
      messageId: null,
    };
    this.applications.push(app);
    this.saveApplications();
    return app;
  },

  update(id, patch) {
    const app = this.get(id);
    if (!app) return null;
    Object.assign(app, patch);
    this.saveApplications();
    return app;
  },

  remove(id) {
    const index = this.applications.findIndex((app) => app.id === id);
    if (index === -1) return false;
    this.applications.splice(index, 1);
    this.saveApplications();
    return true;
  },
};
