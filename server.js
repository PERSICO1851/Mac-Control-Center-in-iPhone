'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { execFile, spawn } = require('node:child_process');
const { promisify } = require('node:util');
const run = promisify(execFile);

if (process.platform !== 'darwin') {
  console.error('Mac Control Center deve essere avviato su macOS.');
  process.exit(1);
}

const PORT = Number(process.env.PORT || 8787);
const TOKEN = process.env.MCC_TOKEN || crypto.randomBytes(24).toString('hex');
const ROOT = __dirname;
const MIME = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml', '.webmanifest':'application/manifest+json' };
const appWhitelist = ['Safari','Google Chrome','Music','Spotify','TV','QuickTime Player','VLC','IINA','System Settings','Finder','Notes','Calendar','Messages','Mail','Photos','Arc','Firefox','Visual Studio Code','Terminal','Shortcuts'];
const shortcutWhitelist = new Set();
const startedAt = Date.now();

function json(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', 'Access-Control-Allow-Origin':'null', 'X-Content-Type-Options':'nosniff' });
  res.end(body);
}
function auth(req) {
  const header = req.headers.authorization || '';
  return header === `Bearer ${TOKEN}`;
}
function safeName(value) { return typeof value === 'string' && value.length > 0 && value.length < 120 && !/[\r\n\0]/.test(value); }
async function command(file, args = [], timeout = 5000) {
  try { const { stdout = '' } = await run(file, args, { timeout, maxBuffer: 1024 * 1024 }); return { ok:true, output:stdout.trim() }; }
  catch (error) { return { ok:false, error:(error.stderr || error.message || 'Comando non disponibile').toString().trim() }; }
}
function appList() { return appWhitelist; }
async function listShortcuts() {
  const result = await command('/usr/bin/shortcuts', ['list'], 10000);
  if (!result.ok) return [];
  return result.output.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 100);
}
async function refreshShortcuts() { const list = await listShortcuts(); shortcutWhitelist.clear(); list.forEach(s => shortcutWhitelist.add(s)); }
async function audioDevices(type) {
  const result = await command('/opt/homebrew/bin/SwitchAudioSource', ['-a','-t',type]);
  if (!result.ok) {
    const intel = await command('/usr/local/bin/SwitchAudioSource', ['-a','-t',type]);
    if (!intel.ok) return { available:false, devices:[], hint:'Installa SwitchAudioSource con: brew install switchaudio-osx' };
    return { available:true, devices:intel.output.split('\n').filter(Boolean) };
  }
  return { available:true, devices:result.output.split('\n').filter(Boolean) };
}
async function currentAudio(type) {
  for (const bin of ['/opt/homebrew/bin/SwitchAudioSource','/usr/local/bin/SwitchAudioSource']) {
    const r = await command(bin, ['-c','-t',type]);
    if (r.ok) return r.output;
  }
  return null;
}
function networkInfo() {
  const entries = [];
  for (const [iface, rows] of Object.entries(os.networkInterfaces())) for (const row of rows || []) if (row.family === 'IPv4' && !row.internal) entries.push({ iface, address:row.address });
  return entries;
}
function parseVolume(out) { const n = Number(out.trim()); return Number.isFinite(n) ? n : 50; }
async function systemState() {
  const volume = await command('/usr/bin/osascript', ['-e','output volume of (get volume settings)']);
  const muted = await command('/usr/bin/osascript', ['-e','output muted of (get volume settings)']);
  const music = await command('/usr/bin/osascript', ['-e','tell application "System Events" to get name of first application process whose frontmost is true']);
  const [outputs, inputs, currentOutput, currentInput] = await Promise.all([audioDevices('output'), audioDevices('input'), currentAudio('output'), currentAudio('input')]);
  let track = { app:null, title:'', artist:'', state:'stopped' };
  for (const [name, script] of [
    ['Music','tell application "Music" to if it is running then return (get {name of current track, artist of current track, player state as text})'],
    ['Spotify','tell application "Spotify" to if it is running then return (get {name of current track, artist of current track, player state as text})']
  ]) {
    const r = await command('/usr/bin/osascript', ['-e',script]);
    if (r.ok && r.output) { const [title='', artist='', state='stopped'] = r.output.split(', '); track = { app:name, title, artist, state:state.toLowerCase() }; break; }
  }
  const wifiHardware = await command('/usr/sbin/networksetup', ['-listallhardwareports']);
  const blocks = wifiHardware.output.split(/\n\s*\n/);
  const wifiBlock = blocks.find(b => /Hardware Port: (Wi-Fi|AirPort)/i.test(b)) || '';
  const wifiDevice = (wifiBlock.match(/Device: (\S+)/) || [])[1];
  const wifiPower = wifiDevice ? await command('/usr/sbin/networksetup', ['-getairportpower',wifiDevice]) : { ok:false };
  const bt = await command('/opt/homebrew/bin/blueutil', ['--power']);
  const btResult = bt.ok ? bt : await command('/usr/local/bin/blueutil', ['--power']);
  return {
    volume:volume.ok ? parseVolume(volume.output) : 50,
    muted:muted.ok ? muted.output.toLowerCase() === 'true' : false,
    activeApp:music.ok ? music.output : 'Mac',
    track,
    audio:{ outputs:outputs.devices, inputs:inputs.devices, output:currentOutput, input:currentInput, available:outputs.available && inputs.available, hint:outputs.hint || inputs.hint || null },
    wifi:{ available:!!wifiDevice, on:/on/i.test(wifiPower.output || ''), interface:wifiDevice || null },
    bluetooth:{ available:btResult.ok, on:btResult.ok ? btResult.output.trim() === '1' : null, hint:'Installa blueutil con: brew install blueutil' },
    shortcuts:await listShortcuts(),
    apps:appList(),
    uptime:Math.floor((Date.now() - startedAt) / 1000)
  };
}
function play(app, action) {
  const verb = ({ play:'play', pause:'pause', toggle:'playpause', next:'next track', previous:'previous track' })[action];
  if (!verb) return Promise.resolve({ ok:false, error:'Azione non valida' });
  const appName = app === 'Spotify' ? 'Spotify' : 'Music';
  return command('/usr/bin/osascript', ['-e',`tell application "${appName}" to ${verb}`]);
}
async function doAction(body) {
  const type = body?.type;
  if (type === 'volume') {
    const value = Number(body.value);
    if (!Number.isInteger(value) || value < 0 || value > 100) return { ok:false, error:'Volume fuori intervallo' };
    return command('/usr/bin/osascript', ['-e',`set volume output volume ${value}`]);
  }
  if (type === 'mute') return command('/usr/bin/osascript', ['-e',`set volume output muted ${body.value ? 'true' : 'false'}`]);
  if (type === 'media') return play(body.app === 'Spotify' ? 'Spotify' : 'Music', body.action);
  if (type === 'audio') {
    if (!['output','input'].includes(body.deviceType) || !safeName(body.name)) return { ok:false, error:'Dispositivo non valido' };
    let r = await command('/opt/homebrew/bin/SwitchAudioSource', ['-t',body.deviceType,'-s',body.name]);
    if (!r.ok) r = await command('/usr/local/bin/SwitchAudioSource', ['-t',body.deviceType,'-s',body.name]);
    return r;
  }
  if (type === 'wifi') {
    const state = body.value ? 'on' : 'off';
    const info = await systemState();
    if (!info.wifi.interface) return { ok:false, error:'Interfaccia Wi-Fi non trovata' };
    return command('/usr/sbin/networksetup', ['-setairportpower',info.wifi.interface,state]);
  }
  if (type === 'bluetooth') {
    const state = body.value ? '1' : '0';
    let r = await command('/opt/homebrew/bin/blueutil', ['--power',state]);
    if (!r.ok) r = await command('/usr/local/bin/blueutil', ['--power',state]);
    return r;
  }
  if (type === 'app') {
    if (!appWhitelist.includes(body.name)) return { ok:false, error:'App non consentita' };
    return command('/usr/bin/open', ['-a',body.name]);
  }
  if (type === 'shortcut') {
    if (!shortcutWhitelist.has(body.name)) { await refreshShortcuts(); if (!shortcutWhitelist.has(body.name)) return { ok:false, error:'Shortcut non trovata' }; }
    return command('/usr/bin/shortcuts', ['run',body.name], 30000);
  }
  if (type === 'power') {
    if (!['sleep','shutdown','restart','lock'].includes(body.action)) return { ok:false, error:'Azione non valida' };
    const script = { sleep:'tell application "System Events" to sleep', shutdown:'tell application "System Events" to shut down', restart:'tell application "System Events" to restart', lock:'tell application "System Events" to keystroke "q" using {control down, command down}' }[body.action];
    if (body.action === 'lock') return command('/usr/bin/osascript', ['-e',script]);
    return command('/usr/bin/osascript', ['-e',script], 15000);
  }
  return { ok:false, error:'Comando sconosciuto' };
}
function bodyJson(req) {
  return new Promise((resolve, reject) => {
    let data = ''; req.on('data', chunk => { data += chunk; if (data.length > 20000) { reject(new Error('Richiesta troppo grande')); req.destroy(); } });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch { reject(new Error('JSON non valido')); } });
  });
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (req.method === 'GET' && url.pathname === '/api/hello') return json(res,200,{ ok:true, name:'Mac Control Center' });
  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, { 'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff' });
    return fs.createReadStream(path.join(ROOT,'public','index.html')).pipe(res);
  }
  if (url.pathname.startsWith('/api/')) {
    if (!auth(req)) return json(res,401,{ error:'Sessione non autorizzata' });
    if (req.method === 'GET' && url.pathname === '/api/state') return json(res,200,await systemState());
    if (req.method === 'POST' && url.pathname === '/api/action') {
      try { const body = await bodyJson(req); const result = await doAction(body); return json(res,result.ok ? 200 : 400,result); }
      catch (error) { return json(res,400,{ ok:false, error:error.message }); }
    }
    return json(res,404,{ error:'Endpoint non trovato' });
  }
  const relative = decodeURIComponent(url.pathname).replace(/^\/+/, '');
  const file = path.resolve(ROOT,'public',relative);
  if (!file.startsWith(path.resolve(ROOT,'public') + path.sep)) return json(res,403,{ error:'Percorso non consentito' });
  fs.readFile(file,(error,data) => {
    if (error) return json(res,404,{ error:'File non trovato' });
    res.writeHead(200,{ 'Content-Type':MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control':'no-cache', 'X-Content-Type-Options':'nosniff' }); res.end(data);
  });
});
server.listen(PORT,'0.0.0.0', async () => {
  await refreshShortcuts();
  const addresses = networkInfo();
  console.log('\nMac Control Center è attivo.');
  console.log('Apri sul tuo iPhone, sulla stessa rete Wi-Fi:');
  addresses.forEach(({address}) => console.log(`  http://${address}:${PORT}/?token=${TOKEN}`));
  console.log('\nIl token è privato: non condividerlo. Premi Ctrl+C per fermare il server.\n');
});
