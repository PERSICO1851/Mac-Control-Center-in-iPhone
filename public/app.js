(() => {
  const $ = (selector) => document.querySelector(selector);
  const tokenParam = new URLSearchParams(location.search).get('token');
  if (tokenParam) { localStorage.setItem('mcc-token', tokenParam); history.replaceState({}, '', location.pathname); }
  let token = localStorage.getItem('mcc-token') || '';
  let language=localStorage.getItem('mcc-language')==='en'?'en':'it';
  const copy={it:{'Audio & musica':'Audio & Music','Controllo quotidiano':'Everyday controls','Comandi rapidi':'Quick actions','I tuoi preferiti':'Your favourites','Il tuo Mac, a portata di mano':'Your Mac, within reach','La tua scrivania.':'Your desk.','Sotto controllo.':'Under control.','Audio, musica, app e automazioni. Tutto sul Mac, tutto qui.':'Audio, music, apps and shortcuts. All from your Mac.','Volume':'Volume','Uscita audio Mac':'Mac audio output','In riproduzione':'Now Playing','Controllo media':'Media controls','Personalizza':'Customize','Wi‑Fi':'Wi‑Fi','Bluetooth':'Bluetooth','Il tuo Mac, in un tap':'Your Mac, one tap away','Connessioni e sistema':'Connectivity & system','Blocca':'Lock','Stop':'Sleep','Riavvia':'Restart','Spegni':'Shut Down','Controlli alimentazione':'Power controls','Apri app':'Open app','Shortcut Mac':'Mac Shortcut','ITALIANO':'ITALIAN','NESSUN BRANO':'NO TRACK'},en:{'Audio & musica':'Audio & Music','Controllo quotidiano':'Everyday controls','Comandi rapidi':'Quick Actions','I tuoi preferiti':'Your Favourites','Il tuo Mac, a portata di mano':'Your Mac, within reach','La tua scrivania.':'Your desk.','Sotto controllo.':'Under control.','Audio, musica, app e automazioni. Tutto sul Mac, tutto qui.':'Audio, music, apps and shortcuts. All from your Mac.','Volume':'Volume','Uscita audio Mac':'Mac audio output','In riproduzione':'Now Playing','Controllo media':'Media controls','Personalizza':'Customize','Wi‑Fi':'Wi-Fi','Bluetooth':'Bluetooth','Il tuo Mac, in un tap':'Your Mac, one tap away','Connessioni e sistema':'Connectivity & system','Blocca':'Lock','Stop':'Sleep','Riavvia':'Restart','Spegni':'Shut Down','Controlli alimentazione':'Power controls','Apri app':'Open app','Shortcut Mac':'Mac Shortcut','ITALIANO':'ENGLISH','NESSUN BRANO':'NO TRACK'}};
  const languageButton=$('#languageBtn');function applyLanguage(){if(!languageButton)return;languageButton.textContent=language.toUpperCase();document.documentElement.lang=language;const map=copy[language];document.querySelectorAll('h1,h2,h3,p,small,.eyebrow,.select-label,.range-labels span').forEach(el=>{const key=el.textContent.trim();if(map[key])el.textContent=map[key];});}applyLanguage();languageButton?.addEventListener('click',()=>{language=language==='it'?'en':'it';localStorage.setItem('mcc-language',language);location.reload();});
  let state = null, toastTimer = 0, confirmAction = null, pendingVolume = 0, volumeTimer = 0, refreshTimer = 0, scheduledRefresh = 0, localSessionChecked = false, refreshTask = null, quickActionSignature = '';
  const headers = { 'Content-Type':'application/json', 'Authorization':`Bearer ${token}` };
  const localHost = ['127.0.0.1','localhost','::1'].includes(location.hostname);
  async function ensureToken(){ if(localSessionChecked)return; localSessionChecked=true; if(localHost){try{const r=await fetch('/api/local-session',{cache:'no-store'});if(r.ok){const d=await r.json();token=d.token;localStorage.setItem('mcc-token',token);headers.Authorization=`Bearer ${token}`;}}catch{}}}
  async function fetchWithTimeout(path, body) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      return await fetch(path, { method:body ? 'POST' : 'GET', headers, body:body ? JSON.stringify(body) : undefined, cache:'no-store', signal:controller.signal });
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('Il Mac non ha risposto entro 9 secondi');
      throw new Error('Il Mac non è raggiungibile dalla rete corrente');
    } finally { clearTimeout(timeout); }
  }
  const api = async (path, body) => {
    await ensureToken();
    let response = await fetchWithTimeout(path, body);
    if(response.status===401&&localHost){localSessionChecked=false;await ensureToken();response=await fetchWithTimeout(path,body);}
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { const error = new Error(data.error || 'Comando non riuscito'); error.status = response.status; throw error; }
    return data;
  };
  function setRemoteEnabled(enabled) {
    ['#volumeSlider','#muteBtn','#outputSelect','#inputSelect','#previousBtn','#playBtn','#nextBtn','#wifiToggle','#bluetoothToggle','#chooseShortcut','#customizeBtn'].forEach(selector => { const el=$(selector); if(el)el.disabled=!enabled; });
    $('#quickGrid').querySelectorAll('button').forEach(button => { button.disabled=!enabled; });
    document.querySelectorAll('[data-power]').forEach(button => { button.disabled=!enabled; });
    document.body.classList.toggle('is-offline',!enabled);
  }
  function setConnection(online, error) {
    $('#connection').classList.toggle('offline',!online);
    $('#connection span').textContent=online?'Mac connesso':error?.status===401?'Link da aggiornare':'Mac non raggiungibile';
    $('#deviceStatus').classList.toggle('offline',!online);
    $('#deviceStatus').lastChild.textContent=online?' CONNESSO':' OFFLINE';
    $('#connectionBanner').hidden=online;
    if(!online){
      const expired=error?.status===401;
      $('#connectionTitle').textContent=expired?'Aggiorna il link iPhone':'Il Mac non risponde';
      $('#connectionHelp').textContent=expired?'Copia di nuovo il link dal menu del Mac e aprilo su iPhone.':'Verifica che il server sia ON e che Mac e iPhone siano sulla stessa rete Wi‑Fi.';
      $('#deviceName').textContent=expired?'Link da aggiornare':'Mac non raggiungibile';
      $('#activeApp').textContent='Ultimi dati non aggiornati';
      $('#uptime').textContent='';
    }
    setRemoteEnabled(online);
    if(online&&state){$('#wifiToggle').disabled=!state.wifi.available;$('#bluetoothToggle').disabled=!state.bluetooth.available;}
  }
  function showToast(message) { const el = $('#toast'); el.textContent = message; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2300); }
  const elapsed = seconds => { if (seconds < 60) return 'attivo ora'; const mins = Math.floor(seconds/60); return mins < 60 ? `attivo da ${mins} min` : `attivo da ${Math.floor(mins/60)} h`; };
  function fillSelect(el, values, current, label) {
    const previous = el.value;
    el.innerHTML = '';
    const list = [...new Set([...(current ? [current] : []), ...values])];
    if (!list.length) { const option = new Option(label, ''); option.disabled = true; el.add(option); el.disabled = true; return; }
    el.disabled = false;
    list.forEach(name => { const option = new Option(name, name); el.add(option); });
    el.value = list.includes(previous) ? previous : (current || list[0]);
  }
  function renderQuickActions(s) {
    const grid=$('#quickGrid');const defaults=[{kind:'app',name:'Safari',label:'Safari'},{kind:'app',name:'Spotify',label:'Spotify'},{kind:'app',name:'Music',label:'Musica'},{kind:'app',name:'System Settings',label:'Impostazioni'}];const actions=(s.config?.quickActions?.length?s.config.quickActions:defaults).slice(0,8);const signature=JSON.stringify(actions);if(signature===quickActionSignature)return;quickActionSignature=signature;grid.replaceChildren();actions.forEach(item=>{const b=document.createElement('button');b.className='quick-card glass';b.dataset.action=item.kind;b.dataset.name=item.name;const symbol=document.createElement('span');const iconKey=item.kind==='shortcut'?'shortcut':({Safari:'safari',Spotify:'spotify',Music:'music','System Settings':'settings'}[item.name]||'app');symbol.className=`quick-symbol ${iconKey}`;symbol.textContent=({shortcut:'⌘',safari:'◉',spotify:'♫',music:'♪',settings:'⚙',app:(item.label||item.name).slice(0,1).toUpperCase()})[iconKey];const copy=document.createElement('span');const title=document.createElement('b');title.textContent=item.label||item.name;const meta=document.createElement('small');meta.textContent=item.kind==='shortcut'?'Shortcut Mac':'Apri app';copy.append(title,meta);const arrow=document.createElement('i');arrow.textContent='↗';b.append(symbol,copy,arrow);grid.append(b);});
  }
  function render(s) {
    state = s;renderQuickActions(s);document.body.classList.toggle('dawn',s.config?.appearance==='dawn');$('#appVersion').textContent=`v${s.version||'3.0.0'}`;const interval=Math.min(60,Math.max(5,Number(s.config?.refreshSeconds)||12));if(interval!==scheduledRefresh){scheduledRefresh=interval;clearInterval(refreshTimer);refreshTimer=setInterval(()=>{if(!document.hidden&&!document.activeElement?.matches('input,select,textarea')&&!document.querySelector('dialog[open]'))refresh(true);},interval*1000);}
    $('#deviceName').textContent = String(s.deviceName || 'Mac collegato').replace(/\.local$/i,'').replace(/[-_]+/g,' '); $('#activeApp').textContent = s.activeApp || 'Pronto'; $('#uptime').textContent = elapsed(s.uptime || 0);
    $('#volumeValue').textContent = s.volume; $('#volumeSlider').value = s.volume; $('#volumeSlider').style.setProperty('--progress', `${s.volume}%`);
    $('#muteBtn').classList.toggle('is-muted', !!s.muted); $('#muteBtn').setAttribute('aria-pressed',String(!!s.muted));
    fillSelect($('#outputSelect'),s.audio.outputs,s.audio.output,'Nessuna uscita trovata'); fillSelect($('#inputSelect'),s.audio.inputs,s.audio.input,'Nessun ingresso trovato');
    const track = s.track || {}; $('.now-card').classList.toggle('is-playing',track.state==='playing'); $('#trackTitle').textContent = track.title || 'Nessun brano'; $('#trackArtist').textContent = track.artist || 'Apri Musica o Spotify sul Mac'; $('#mediaApp').textContent = track.app || 'Controllo media';
    $('#playIcon').innerHTML = track.state === 'playing' ? '<path d="M7 5h4v14H7zM14 5h4v14h-4z"/>' : '<path d="m8 5 12 7-12 7V5Z"/>';
    $('#wifiState').textContent = s.wifi.available ? (s.wifi.on ? 'ATTIVO' : 'SPENTO') : 'N/D'; $('#wifiState').className = `state-tag ${s.wifi.on ? 'on' : 'off'}`; $('#wifiToggle').classList.toggle('on',!!s.wifi.on); $('#wifiToggle').setAttribute('aria-pressed',String(!!s.wifi.on)); $('#wifiToggle').disabled = !s.wifi.available;
    const bluetoothKnown=s.bluetooth.available&&typeof s.bluetooth.on==='boolean';$('#bluetoothState').textContent=bluetoothKnown?(s.bluetooth.on?'ATTIVO':'SPENTO'):'N/D';$('#bluetoothState').className=`state-tag ${bluetoothKnown?(s.bluetooth.on?'on':'off'):'unknown'}`;$('#bluetoothToggle').classList.toggle('on',bluetoothKnown&&s.bluetooth.on);$('#bluetoothToggle').setAttribute('aria-pressed',String(bluetoothKnown&&s.bluetooth.on));$('#bluetoothToggle').disabled=!bluetoothKnown;const connectedBluetooth=s.bluetooth.connected||[];$('#bluetoothDetail').textContent=connectedBluetooth.length?connectedBluetooth.join(' · '):(bluetoothKnown?(s.bluetooth.on?'Attivo sul Mac':'Radio spenta sul Mac'):(s.bluetooth.hint||'Stato non disponibile'));
    const shortcutCount=$('#shortcutCount');if(shortcutCount)shortcutCount.textContent=`${s.shortcuts.length} disponibili`;$('#shortcutState').textContent=s.shortcuts.length?`${s.shortcuts.length} PRONTE`:'NESSUNA';
  }
  async function refresh(silent = false) { if(refreshTask)return refreshTask;$('#refreshBtn').setAttribute('aria-busy','true');$('#refreshBtn').classList.add('loading');refreshTask=(async()=>{try{const next=await api('/api/state');try{render(next);setConnection(true);}catch(renderError){console.error('Errore durante l’aggiornamento dell’interfaccia',renderError);showToast('Errore nell’interfaccia: aggiorna la pagina');}}catch(error){state=null;setConnection(false,error);if(!silent)showToast(error.status===401?'Link non valido: copialo di nuovo dal menu del Mac':error.message);}finally{refreshTask=null;$('#refreshBtn').setAttribute('aria-busy','false');$('#refreshBtn').classList.remove('loading');}})();return refreshTask; }
  async function act(body, success = 'Fatto') { try { const result = await api('/api/action', body); if (result.ok === false) throw new Error(result.error || 'Comando non riuscito'); showToast(success); setTimeout(() => refresh(true), 500); } catch (error) { if(error.status===401||!error.status){state=null;setConnection(false,error);} showToast(error.message); } }
  $('#refreshBtn').addEventListener('click', () => refresh());
  document.querySelector('[data-refresh]').addEventListener('click',()=>refresh());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh(true);});
  const layoutModeBtn=$('#layoutModeBtn');
  function applyCompactMode(enabled){document.body.classList.toggle('compact-mode',enabled);localStorage.setItem('mcc-compact-mode',enabled?'1':'0');layoutModeBtn.setAttribute('aria-pressed',String(enabled));const label=enabled?'Esci dalla modalità compatta':'Attiva modalità compatta a schermo intero';layoutModeBtn.setAttribute('aria-label',label);layoutModeBtn.title=label;}
  applyCompactMode(localStorage.getItem('mcc-compact-mode')==='1');
  layoutModeBtn.addEventListener('click',async()=>{const enabled=!document.body.classList.contains('compact-mode');applyCompactMode(enabled);if(enabled&&document.documentElement.requestFullscreen){try{await document.documentElement.requestFullscreen();}catch{}}else if(!enabled&&document.fullscreenElement){try{await document.exitFullscreen();}catch{}}});
  document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&document.body.classList.contains('compact-mode'))applyCompactMode(false);});
  $('#volumeSlider').addEventListener('input', event => { const value = Number(event.target.value); $('#volumeValue').textContent = value; event.target.style.setProperty('--progress', `${value}%`); pendingVolume = value; clearTimeout(volumeTimer); volumeTimer = setTimeout(() => act({type:'volume',value:pendingVolume},`Volume ${pendingVolume}%`),180); });
  $('#volumeSlider').addEventListener('change',()=>{clearTimeout(volumeTimer);act({type:'volume',value:Number($('#volumeSlider').value)},`Volume ${$('#volumeSlider').value}%`);});
  $('#muteBtn').addEventListener('click', () => act({type:'mute',value:!(state && state.muted)},state && state.muted ? 'Audio attivato' : 'Audio disattivato'));
  $('#outputSelect').addEventListener('change',e => act({type:'audio',deviceType:'output',name:e.target.value},`Uscita: ${e.target.value}`));
  $('#inputSelect').addEventListener('change',e => act({type:'audio',deviceType:'input',name:e.target.value},`Ingresso: ${e.target.value}`));
  const media = action => act({type:'media',action,app:state?.track?.app || 'Music'},'Comando inviato');
  $('#previousBtn').addEventListener('click',() => media('previous')); $('#nextBtn').addEventListener('click',() => media('next')); $('#playBtn').addEventListener('click',() => media('toggle'));
  $('#wifiToggle').addEventListener('click',() => act({type:'wifi',value:!state?.wifi?.on},state?.wifi?.on ? 'Wi‑Fi disattivato' : 'Wi‑Fi attivato'));
  $('#bluetoothToggle').addEventListener('click',() => { if (!state?.bluetooth?.available||typeof state.bluetooth.on!=='boolean') return showToast(state?.bluetooth?.hint||'Stato Bluetooth non disponibile'); act({type:'bluetooth',value:!state.bluetooth.on},state.bluetooth.on ? 'Bluetooth disattivato' : 'Bluetooth attivato'); });
  $('#quickGrid').addEventListener('click', event => { const button=event.target.closest('.quick-card'); if(!button)return; const name=button.dataset.name;if(button.dataset.action==='shortcut')return act({type:'shortcut',name},`Avviata: ${name}`);act({type:'app',name},`Apro ${name}`); });
  const shortcutDialog = $('#shortcutDialog');
  function openShortcuts() { const list=$('#shortcutList');list.innerHTML='';const pinned=(state?.config?.quickActions||[]).filter(x=>x.kind==='shortcut').map(x=>x.name);(state?.shortcuts||[]).forEach(name=>{const row=document.createElement('div');row.className='shortcut-item';const runButton=document.createElement('button');runButton.className='shortcut-run';runButton.textContent=name;runButton.addEventListener('click',async()=>{shortcutDialog.close();await act({type:'shortcut',name},`Avviata: ${name}`)});const pinButton=document.createElement('button');pinButton.className='pin-button';pinButton.setAttribute('aria-label',pinned.includes(name)?'Rimuovi dai comandi rapidi':'Aggiungi ai comandi rapidi');pinButton.textContent=pinned.includes(name)?'★':'☆';pinButton.addEventListener('click',async()=>{let actions=[...(state?.config?.quickActions||[])];if(pinned.includes(name))actions=actions.filter(a=>!(a.kind==='shortcut'&&a.name===name));else if(actions.length<8)actions.push({kind:'shortcut',name,label:name});else return showToast('Puoi aggiungere al massimo 8 comandi');try{await api('/api/settings',{quickActions:actions,refreshSeconds:state.config.refreshSeconds,appearance:state.config.appearance});shortcutDialog.close();await refresh(true);openShortcuts();}catch(e){showToast(e.message);}});row.append(runButton,pinButton);list.append(row);});if(!list.children.length){const empty=document.createElement('p');empty.textContent='Non ho trovato shortcut. Crea una nell’app Comandi Rapidi sul Mac, poi aggiorna.';list.append(empty);}shortcutDialog.showModal();}
  $('#chooseShortcut').addEventListener('click',openShortcuts); $('#customizeBtn').addEventListener('click',()=>{location.href=`/settings?token=${encodeURIComponent(token||'')}`;});
  $('.close-dialog').addEventListener('click',()=>shortcutDialog.close());
  const confirmDialog = $('#confirmDialog');
  const powerText = {lock:['Bloccare il Mac?','Lo schermo si bloccherà e il Mac resterà attivo.'],sleep:['Mettere il Mac in stop?','Il Mac entrerà in stop; la rete potrebbe interrompersi.'],restart:['Riavviare il Mac?','Le app aperte potrebbero chiudersi.'],shutdown:['Spegnere il Mac?','Le app aperte potrebbero chiudersi.']};
  document.querySelectorAll('[data-power]').forEach(button => button.addEventListener('click',()=>{confirmAction=button.dataset.power;const [title,copy]=powerText[confirmAction];$('#confirmTitle').textContent=title;$('#confirmCopy').textContent=copy;$('#confirmPower').textContent=confirmAction==='shutdown'?'Spegni ora  ⏻':'Continua  →';confirmDialog.showModal();}));
  document.querySelectorAll('.close-confirm').forEach(button => button.addEventListener('click',()=>confirmDialog.close()));
  $('#confirmPower').addEventListener('click',async()=>{confirmDialog.close();if(confirmAction)await act({type:'power',action:confirmAction},confirmAction==='shutdown'?'Spegnimento richiesto':'Comando inviato');});
  const onboarding = $('#onboarding'); if (!localStorage.getItem('mcc-onboarded') && /iPhone|iPad|iPod/i.test(navigator.userAgent) && !window.navigator.standalone) onboarding.hidden=false;
  $('#dismissOnboarding').addEventListener('click',()=>{localStorage.setItem('mcc-onboarded','1');onboarding.hidden=true;});
  setRemoteEnabled(false);
  refresh();
})();
