'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const CONFIG_DIR = process.env.MCC_CONFIG_DIR || path.join(os.homedir(), 'Library', 'Application Support', 'MacControlCenter');
const CONFIG_PATH = path.join(CONFIG_DIR, 'config.json');
const DEFAULTS = {
  quickActions: [
    { kind:'app', name:'Safari', label:'Safari' },
    { kind:'app', name:'Music', label:'Musica' },
    { kind:'app', name:'System Settings', label:'Impostazioni' }
  ],
  refreshSeconds: 12,
  appearance: 'midnight'
};

function cleanLabel(value) {
  return typeof value === 'string' ? value.trim().replace(/[\r\n\0]/g, '').slice(0, 40) : '';
}
function validate(raw, appNames, shortcutNames) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Impostazioni non valide');
  const actions = Array.isArray(raw.quickActions) ? raw.quickActions.slice(0, 8) : DEFAULTS.quickActions;
  const quickActions = actions.map(item => {
    if (!item || !['app','shortcut'].includes(item.kind) || typeof item.name !== 'string') return null;
    const name = item.name.trim();
    const allowed = item.kind === 'app' ? appNames.includes(name) : shortcutNames.includes(name);
    if (!allowed) return null;
    return { kind:item.kind, name, label:cleanLabel(item.label) || name };
  }).filter(Boolean);
  const refreshSeconds = [6,12,20,30].includes(Number(raw.refreshSeconds)) ? Number(raw.refreshSeconds) : DEFAULTS.refreshSeconds;
  const appearance = raw.appearance === 'dawn' ? 'dawn' : 'midnight';
  return { quickActions, refreshSeconds, appearance };
}
function load(appNames = [], shortcutNames = []) {
  try {
    const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    return validate(raw, appNames, shortcutNames);
  } catch {
    return { ...DEFAULTS, quickActions:DEFAULTS.quickActions.map(x => ({ ...x })) };
  }
}
function save(raw, appNames, shortcutNames) {
  const value = validate(raw, appNames, shortcutNames);
  fs.mkdirSync(CONFIG_DIR, { recursive:true, mode:0o700 });
  fs.writeFileSync(CONFIG_PATH, `${JSON.stringify(value, null, 2)}\n`, { mode:0o600 });
  fs.chmodSync(CONFIG_PATH, 0o600);
  return value;
}
module.exports = { DEFAULTS, load, save };
