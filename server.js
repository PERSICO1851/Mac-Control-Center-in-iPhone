'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { load:loadConfig, save:saveConfig } = require('./config');
const pkg = require('./package.json');
const { execFile, spawn } = require('node:child_process');
const { promisify } = require('node:util');
const run = promisify(execFile);

if (process.platform !== 'darwin') {
  console.error('Mac Control Center deve essere avviato su macOS.');
  process.exit(1);
}

const PORT = Number(process.env.PORT || 8787);
function getToken() {
  if (process.env.MCC_TOKEN) return process.env.MCC_TOKEN;
  const tokenPath = process.env.MCC_TOKEN_PATH || path.join(os.homedir(),'Library','Application Support','MacControlCenter','remote-token');
  try { const existing = fs.readFileSync(tokenPath,'utf8').trim(); if (/^[a-f0-9]{64}$/i.test(existing)) return existing; } catch {}
  const next = crypto.randomBytes(32).toString('hex');
  try { fs.mkdirSync(path.dirname(tokenPath),{recursive:true,mode:0o700}); fs.writeFileSync(tokenPath,`${next}\n`,{mode:0o600}); fs.chmodSync(tokenPath,0o600); } catch (error) { console.error(`Token locale non salvato: ${error.message}`); }
  return next;
}
const TOKEN = getToken();
const ROOT = __dirname;
const MIME = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml', '.webmanifest':'application/manifest+json' };
const shortcutWhitelist = new Set();
let shortcutCache = [];
let shortcutCacheAt = 0;
let appCache = [];
let appCacheAt = 0;
const startedAt = Date.now();
let dependencyInstall = { status:'idle', message:'Controllo iniziale', updatedAt:Date.now() };

function json(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', 'Access-Control-Allow-Origin':'null', 'X-Content-Type-Options':'nosniff' });
  res.end(body);
}
function auth(req) {
  const header = req.headers.authorization || '';
  return header === `Bearer ${TOKEN}`;
}
function isLoopback(req) { return ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress || ''); }
function safeName(value) { return typeof value === 'string' && value.length > 0 && value.length < 120 && !/[\r\n\0]/.test(value); }
async function command(file, args = [], timeout = 5000) {
  try { const { stdout = '' } = await run(file, args, { timeout, maxBuffer: 1024 * 1024 }); return { ok:true, output:stdout.trim() }; }
  catch (error) { return { ok:false, error:(error.stderr || error.message || 'Comando non disponibile').toString().trim() }; }
}
function appList(force = false) {
  if (!force && Date.now() - appCacheAt < 60000) return appCache;
  const homeApps = path.join(os.homedir(), 'Applications');
  const roots = ['/Applications', '/System/Applications', homeApps];
  const names = new Set(['Finder','Shortcuts','System Settings']);
  for (const root of roots) {
    try { for (const entry of fs.readdirSync(root)) if (entry.endsWith('.app')) names.add(entry.slice(0,-4)); } catch {}
  }
  appCache = [...names].sort((a,b)=>a.localeCompare(b)); appCacheAt = Date.now(); return appCache;
}
async function listShortcuts(force = false) {
  if (!force && Date.now() - shortcutCacheAt < 30000) return shortcutCache;
  const result = await command('/usr/bin/shortcuts', ['list'], 5000);
  if (result.ok) shortcutCache = result.output.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 100);
  shortcutCacheAt = Date.now();
  return shortcutCache;
}
async function refreshShortcuts() { const list = await listShortcuts(true); shortcutWhitelist.clear(); list.forEach(s => shortcutWhitelist.add(s)); }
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

function findExecutable(paths) { return paths.find(candidate => { try { fs.accessSync(candidate, fs.constants.X_OK); return true; } catch { return false; } }) || null; }
async function dependencyState() {
  const brew = findExecutable(['/opt/homebrew/bin/brew','/usr/local/bin/brew']);
  const audio = findExecutable(['/opt/homebrew/bin/SwitchAudioSource','/usr/local/bin/SwitchAudioSource']);
  const bluetooth = findExecutable(['/opt/homebrew/bin/blueutil','/usr/local/bin/blueutil']);
  const brightness = findExecutable(['/opt/homebrew/bin/brightness','/usr/local/bin/brightness']);
  return {
    node:{ installed:true, version:process.version, required:'18+' },
    homebrew:{ installed:!!brew, path:brew },
    audio:{ installed:!!audio, path:audio, package:'switchaudio-osx', description:'Selezione dispositivo audio' },
    bluetooth:{ installed:!!bluetooth, path:bluetooth, package:'blueutil', description:'Controllo Bluetooth' },
    brightness:{ installed:!!brightness, path:brightness, package:'brightness', description:'Luminosità display' },
    install:dependencyInstall
  };
}
function startDependencyInstall() {
  if (dependencyInstall.status === 'running') return;
  const brew = findExecutable(['/opt/homebrew/bin/brew','/usr/local/bin/brew']);
  if (!brew) { dependencyInstall = { status:'blocked', message:'Homebrew non è installato. Installa Homebrew, poi riavvia l’app.', updatedAt:Date.now() }; return; }
  const packages = [];
  if (!findExecutable(['/opt/homebrew/bin/SwitchAudioSource','/usr/local/bin/SwitchAudioSource'])) packages.push('switchaudio-osx');
  if (!findExecutable(['/opt/homebrew/bin/blueutil','/usr/local/bin/blueutil'])) packages.push('blueutil');
  if (!findExecutable(['/opt/homebrew/bin/brightness','/usr/local/bin/brightness'])) packages.push('brightness');
  if (!packages.length) { dependencyInstall = { status:'done', message:'Tutte le dipendenze opzionali sono pronte.', updatedAt:Date.now() }; return; }
  dependencyInstall = { status:'running', message:`Homebrew installa ${packages.join(' e ')}…`, updatedAt:Date.now() };
  const child = spawn(brew,['install',...packages],{ stdio:['ignore','ignore','pipe'] });
  let errorTail = '';
  child.stderr.on('data',chunk => { errorTail = (errorTail + chunk.toString()).slice(-800); });
  child.on('error',error => { dependencyInstall = { status:'error', message:`Installazione non riuscita: ${error.message}`, updatedAt:Date.now() }; });
  child.on('close',code => {
    if (code === 0) dependencyInstall = { status:'done', message:'Dipendenze installate. Aggiorno lo stato…', updatedAt:Date.now() };
    else dependencyInstall = { status:'error', message:`Homebrew ha terminato con codice ${code}. ${errorTail.trim().slice(-300)}`, updatedAt:Date.now() };
  });
}

function parseVolume(out) { const n = Number(out.trim()); return Number.isFinite(n) ? n : 50; }
function parseBluetoothPower(result) {
  if (!result?.ok) return null;
  const output = String(result.output || '').trim().toLowerCase();
  if (/^(?:1|on|true)$/.test(output)) return true;
  if (/^(?:0|off|false)$/.test(output)) return false;
  try {
    const data = JSON.parse(output);
    const value = data?.power ?? data?.powered ?? data?.state;
    if (value === true || value === 1 || /^(?:1|on|true)$/i.test(String(value))) return true;
    if (value === false || value === 0 || /^(?:0|off|false)$/i.test(String(value))) return false;
  } catch {}
  return null;
}
function parseBluetoothDevices(result) {
  if (!result?.ok || !result.output.trim()) return [];
  try {
    const data = JSON.parse(result.output);
    const rows = Array.isArray(data) ? data : (Array.isArray(data?.devices) ? data.devices : []);
    return rows.map(device => typeof device === 'string' ? device : (device.name || device.address || device.addressString || '')).filter(Boolean).slice(0,12);
  } catch {
    return result.output.split('\n').map(line => line.trim()).filter(Boolean).slice(0,12);
  }
}
async function bluetoothState() {
  const binary=findExecutable(['/opt/homebrew/bin/blueutil','/usr/local/bin/blueutil']);
  if (!binary) return {available:false,on:null,hint:'blueutil non installato',connected:[]};
  const result=await command(binary,['--power'],9000);
  const on=parseBluetoothPower(result);
  if(on===null)return {available:false,on:null,hint:(result.error||'blueutil non ha restituito uno stato valido').slice(0,160),connected:[]};
  const connected=await command(binary,['--format','json','--connected'],9000);
  return {available:true,on,hint:null,connected:parseBluetoothDevices(connected)};
}
function parseDisplayBrightness(output) {
  const lines=String(output||'').split(/\r?\n/);
  const main=lines.find(line=>/display\s+\d+:.*\bmain\b/i.test(line));
  const index=main?.match(/display\s+(\d+):/i)?.[1];
  const candidates=index?[index,...lines.map(line=>line.match(/display\s+(\d+):/i)?.[1]).filter(Boolean)]:lines.map(line=>line.match(/display\s+(\d+):/i)?.[1]).filter(Boolean);
  for(const id of [...new Set(candidates)]) { const line=lines.find(row=>new RegExp(`display\\s+${id}:\\s*brightness\\s+([0-9.]+)`,'i').test(row)); const match=line?.match(/brightness\s+([0-9.]+)/i); if(match){const value=Number(match[1]);if(Number.isFinite(value)&&value>=0&&value<=1)return value;} }
  return null;
}
async function screenshotData() {
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'mcc-screen-'));
  fs.chmodSync(directory,0o700);
  const file=path.join(directory,'capture.png');
  try {
    const result=await command('/usr/sbin/screencapture',['-x','-t','png',file],20000);
    if(!result.ok)throw new Error(result.error||'Registrazione schermo non consentita');
    const stat=fs.statSync(file);if(stat.size>20*1024*1024)throw new Error('Screenshot superiore a 20 MB');
    return `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;
  } finally { try{fs.rmSync(directory,{recursive:true,force:true});}catch{} }
}
async function systemState() {
  const trackScript = `if application "Music" is running then
 tell application "Music" to return "Music|" & (get name of current track) & "|" & (get artist of current track) & "|" & (get player state as text)
else if application "Spotify" is running then
 tell application "Spotify" to return "Spotify|" & (get name of current track) & "|" & (get artist of current track) & "|" & (get player state as text)
end if`;
  const wifiHardwarePromise = command('/usr/sbin/networksetup', ['-listallhardwareports'], 2500);
  const brightnessPath=findExecutable(['/opt/homebrew/bin/brightness','/usr/local/bin/brightness']);
  const brightnessPromise=brightnessPath?command(brightnessPath,['-l'],4000):Promise.resolve({ok:false,output:''});
  const [volume, muted, trackResult, outputs, inputs, currentOutput, currentInput, wifiHardware, bluetooth, shortcuts, brightnessResult] = await Promise.all([
    command('/usr/bin/osascript', ['-e','output volume of (get volume settings)'], 2500),
    command('/usr/bin/osascript', ['-e','output muted of (get volume settings)'], 2500),
    command('/usr/bin/osascript', ['-e',trackScript], 2500),
    audioDevices('output'), audioDevices('input'), currentAudio('output'), currentAudio('input'), wifiHardwarePromise,
    bluetoothState(),
    listShortcuts(),brightnessPromise
  ]);
  const trackParts = trackResult.ok ? trackResult.output.split('|') : [];
  const track = trackParts.length >= 4 ? { app:trackParts[0], title:trackParts[1], artist:trackParts[2], state:trackParts[3].toLowerCase() } : { app:null,title:'',artist:'',state:'stopped' };
  const blocks = wifiHardware.output.split(/\n\s*\n/);
  const wifiBlock = blocks.find(b => /Hardware Port: (Wi-Fi|AirPort)/i.test(b)) || '';
  const wifiDevice = (wifiBlock.match(/Device: (\S+)/) || [])[1];
  const wifiPower = wifiDevice ? await command('/usr/sbin/networksetup', ['-getairportpower',wifiDevice], 2500) : { ok:false, output:'' };
  return {
    volume:volume.ok ? parseVolume(volume.output) : 50,
    brightness:{available:brightnessResult.ok&&parseDisplayBrightness(brightnessResult.output)!==null,value:brightnessResult.ok?parseDisplayBrightness(brightnessResult.output):null},
    muted:muted.ok ? muted.output.toLowerCase() === 'true' : false,
    activeApp:track.app || 'Mac pronto',
    track,
    audio:{ outputs:outputs.devices, inputs:inputs.devices, output:currentOutput, input:currentInput, available:outputs.available && inputs.available, hint:outputs.hint || inputs.hint || null },
    wifi:{ available:!!wifiDevice, on:/on/i.test(wifiPower.output || ''), interface:wifiDevice || null },
    bluetooth:{ ...bluetooth, hint:bluetooth.available ? null : `${bluetooth.hint}. Installa o aggiorna: brew install blueutil` },
    shortcuts,
    config:loadConfig(appList(), shortcuts),
    deviceName:os.hostname(),
    version:pkg.version,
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
  if (type === 'brightness') {
    const value=Number(body.value);if(!Number.isInteger(value)||value<0||value>100)return {ok:false,error:'Luminosità fuori intervallo'};
    const binary=findExecutable(['/opt/homebrew/bin/brightness','/usr/local/bin/brightness']);if(!binary)return {ok:false,error:'Installa brightness con Homebrew'};
    return command(binary,['-m',(value/100).toFixed(2)],8000);
  }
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
    let r = await command('/opt/homebrew/bin/blueutil', ['--power',state],15000);
    if (!r.ok) r = await command('/usr/local/bin/blueutil', ['--power',state],15000);
    return r;
  }
  if (type === 'app') {
    if (!appList().includes(body.name)) return { ok:false, error:'App non trovata sul Mac' };
    return command('/usr/bin/open', ['-a',body.name]);
  }
  if (type === 'shortcut') {
    if (!shortcutWhitelist.has(body.name)) { await refreshShortcuts(); if (!shortcutWhitelist.has(body.name)) return { ok:false, error:'Shortcut non trovata' }; }
    return command('/usr/bin/shortcuts', ['run',body.name], 30000);
  }
  if (type === 'power') {
    if (!['sleep','shutdown','restart','lock'].includes(body.action)) return { ok:false, error:'Azione non valida' };
    const script = { sleep:'tell application "System Events" to sleep', shutdown:'tell application "System Events" to shut down', restart:'tell application "System Events" to restart', lock:'tell application "System Events" to keystroke "q" using {control down, command down}' }[body.action];
    if (body.action === 'lock') return command('/usr/bin/osascript', ['-e',script], 10000);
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
  if (req.method === 'GET' && url.pathname === '/api/hello') return json(res,200,{ ok:true, name:'Mac Control Center', addresses:networkInfo() });
  if (req.method === 'GET' && url.pathname === '/manifest.webmanifest') {
    let manifest;
    try { manifest=JSON.parse(fs.readFileSync(path.join(ROOT,'public','manifest.webmanifest'),'utf8')); }
    catch { return json(res,500,{error:'Manifest non disponibile'}); }
    const launchToken=url.searchParams.get('token') || '';
    if (/^[a-f0-9]{64}$/i.test(launchToken)) manifest.start_url=`/?token=${encodeURIComponent(launchToken)}`;
    res.writeHead(200,{'Content-Type':'application/manifest+json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    return res.end(JSON.stringify(manifest));
  }
  if (req.method === 'GET' && url.pathname === '/api/local-session') {
    if (!isLoopback(req)) return json(res,403,{ error:'Sessione locale non consentita' });
    return json(res,200,{ token:TOKEN });
  }
  if (req.method === 'GET' && url.pathname === '/setup') {
    res.writeHead(200, { 'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff' });
    return fs.createReadStream(path.join(ROOT,'public','setup.html')).pipe(res);
  }
  if (req.method === 'GET' && url.pathname === '/settings') {
    res.writeHead(200, { 'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff' });
    return fs.createReadStream(path.join(ROOT,'public','settings.html')).pipe(res);
  }
  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, { 'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff' });
    const launchToken=url.searchParams.get('token') || '';
    return fs.readFile(path.join(ROOT,'public','index.html'),'utf8',(error,html) => {
      if (error) return json(res,500,{error:'Pagina non disponibile'});
      const manifestHref=/^[a-f0-9]{64}$/i.test(launchToken)
        ? `/manifest.webmanifest?token=${encodeURIComponent(launchToken)}`
        : '/manifest.webmanifest';
      res.end(html.replace('<link rel="manifest" href="/manifest.webmanifest">',`<link rel="manifest" href="${manifestHref}">`));
    });
  }
  if (url.pathname.startsWith('/api/')) {
    if (!auth(req)) return json(res,401,{ error:'Sessione non autorizzata' });
    if (req.method === 'GET' && url.pathname === '/api/state') return json(res,200,await systemState());
    if (req.method === 'POST' && url.pathname === '/api/server/stop') {
      if (!isLoopback(req)) return json(res,403,{ok:false,error:'Arresto consentito solo dal Mac'});
      json(res,200,{ok:true});
      setTimeout(()=>server.close(()=>process.exit(0)),250).unref();
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/screenshot') { try{return json(res,200,{ok:true,dataUrl:await screenshotData()});}catch(error){return json(res,403,{ok:false,error:(error.message||'Screenshot non disponibile').slice(0,240)});} }
    if (req.method === 'GET' && url.pathname === '/api/dependencies') return json(res,200,await dependencyState());
    if (req.method === 'POST' && url.pathname === '/api/system-permissions') { const result=await command('/usr/bin/osascript',['-e','tell application \"System Events\" to get name of current user'],10000); return json(res,result.ok?200:403,{ok:result.ok,error:result.error||null}); }
    if (req.method === 'POST' && url.pathname === '/api/dependencies/install') { startDependencyInstall(); return json(res,200,{ ok:true,install:dependencyInstall }); }
    if (req.method === 'GET' && url.pathname === '/api/settings') {
      const shortcuts = await listShortcuts(true); const apps = appList(true);
      return json(res,200,{ config:loadConfig(apps,shortcuts), apps, shortcuts, version:pkg.version });
    }
    if (req.method === 'POST' && url.pathname === '/api/settings') {
      try { const body = await bodyJson(req); const shortcuts = await listShortcuts(true); const apps = appList(true); const config = saveConfig(body,apps,shortcuts); return json(res,200,{ ok:true,config }); }
      catch (error) { return json(res,400,{ ok:false,error:error.message }); }
    }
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
  const deps = await dependencyState();
  if (deps.homebrew.installed && (!deps.audio.installed || !deps.bluetooth.installed || !deps.brightness.installed)) {
    if (process.env.MCC_SKIP_AUTO_DEPENDENCIES !== '1') startDependencyInstall();
    else dependencyInstall = { status:'idle', message:'Componenti mancanti; installazione saltata per il controllo di debug.', updatedAt:Date.now() };
  } else if (!deps.homebrew.installed && (!deps.audio.installed || !deps.bluetooth.installed || !deps.brightness.installed)) {
    dependencyInstall = { status:'blocked', message:'Homebrew non è installato. Le funzioni base sono pronte; installa Homebrew per configurare tutti i controlli.', updatedAt:Date.now() };
  } else {
    dependencyInstall = { status:'done', message:'Tutte le dipendenze sono pronte.', updatedAt:Date.now() };
  }
  console.log('Controllo dipendenze:');
  console.log(`  http://127.0.0.1:${PORT}/setup?token=${TOKEN}`);
  console.log('Impostazioni sul Mac:');
  console.log(`  http://127.0.0.1:${PORT}/settings?token=${TOKEN}`);
  console.log('Apri sul tuo iPhone, sulla stessa rete Wi-Fi:');
  addresses.forEach(({address}) => console.log(`  http://${address}:${PORT}/?token=${TOKEN}`));
  console.log('\nIl token è privato: non condividerlo. Premi Ctrl+C per fermare il server.\n');
});
