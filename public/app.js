(() => {
  const $ = (selector) => document.querySelector(selector);
  const tokenParam = new URLSearchParams(location.search).get('token');
  if (tokenParam) { localStorage.setItem('mcc-token', tokenParam); history.replaceState({}, '', location.pathname); }
  let token = localStorage.getItem('mcc-token') || '';
  let state = null, toastTimer = 0, confirmAction = null, pendingVolume = 0, volumeTimer = 0, refreshTimer = 0, scheduledRefresh = 0, localSessionChecked = false;
  const headers = { 'Content-Type':'application/json', 'Authorization':`Bearer ${token}` };
  const localHost = ['127.0.0.1','localhost','::1'].includes(location.hostname);
  async function ensureToken(){ if(localSessionChecked)return; localSessionChecked=true; if(localHost){try{const r=await fetch('/api/local-session',{cache:'no-store'});if(r.ok){const d=await r.json();token=d.token;localStorage.setItem('mcc-token',token);headers.Authorization=`Bearer ${token}`;}}catch{}}}
  const api = async (path, body) => {
    await ensureToken();
    let response = await fetch(path, { method:body ? 'POST' : 'GET', headers, body:body ? JSON.stringify(body) : undefined, cache:'no-store' });
    if(response.status===401&&localHost){localSessionChecked=false;await ensureToken();response=await fetch(path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,cache:'no-store'});}
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Comando non riuscito');
    return data;
  };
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
    const grid=$('#quickGrid');grid.replaceChildren();const defaults=[{kind:'app',name:'Safari',label:'Safari'},{kind:'app',name:'Spotify',label:'Spotify'},{kind:'app',name:'Music',label:'Musica'},{kind:'app',name:'System Settings',label:'Impostazioni'}];const actions=(s.config?.quickActions?.length?s.config.quickActions:defaults).slice(0,8);actions.forEach(item=>{const b=document.createElement('button');b.className='quick-card glass';b.dataset.action=item.kind;b.dataset.name=item.name;const symbol=document.createElement('span');symbol.className=`quick-symbol ${item.kind==='shortcut'?'shortcut':'safari'}`;symbol.textContent=item.kind==='shortcut'?'⌘':'◉';const copy=document.createElement('span');const title=document.createElement('b');title.textContent=item.label||item.name;const meta=document.createElement('small');meta.textContent=item.kind==='shortcut'?'Shortcut Mac':'Apri app';copy.append(title,meta);const arrow=document.createElement('i');arrow.textContent='↗';b.append(symbol,copy,arrow);grid.append(b);});
  }
  function render(s) {
    state = s;renderQuickActions(s);document.body.classList.toggle('dawn',s.config?.appearance==='dawn');$('#appVersion').textContent=`v${s.version||'0.2.1'}`;const interval=Number(s.config?.refreshSeconds)||12;if(interval!==scheduledRefresh){scheduledRefresh=interval;clearInterval(refreshTimer);refreshTimer=setInterval(()=>refresh(true),interval*1000);}
    $('#connection').classList.remove('offline'); $('#connection span').textContent = 'Mac connesso';
    $('#deviceName').textContent = 'Mac collegato'; $('#activeApp').textContent = s.activeApp || 'Pronto'; $('#uptime').textContent = elapsed(s.uptime || 0);
    $('#volumeValue').textContent = s.volume; $('#volumeSlider').value = s.volume; $('#volumeSlider').style.setProperty('--progress', `${s.volume}%`);
    $('#muteBtn').classList.toggle('is-muted', !!s.muted); $('#muteBtn').setAttribute('aria-pressed',String(!!s.muted));
    fillSelect($('#outputSelect'),s.audio.outputs,s.audio.output,'Nessuna uscita trovata'); fillSelect($('#inputSelect'),s.audio.inputs,s.audio.input,'Nessun ingresso trovato');
    const track = s.track || {}; $('#trackTitle').textContent = track.title || 'Nessun brano'; $('#trackArtist').textContent = track.artist || 'Apri Musica o Spotify sul Mac'; $('#mediaApp').textContent = track.app || 'Controllo media';
    $('#playIcon').innerHTML = track.state === 'playing' ? '<path d="M7 5h4v14H7zM14 5h4v14h-4z"/>' : '<path d="m8 5 12 7-12 7V5Z"/>';
    $('#wifiState').textContent = s.wifi.available ? (s.wifi.on ? 'ATTIVO' : 'SPENTO') : 'N/D'; $('#wifiState').className = `state-tag ${s.wifi.on ? 'on' : 'off'}`; $('#wifiToggle').classList.toggle('on',!!s.wifi.on); $('#wifiToggle').disabled = !s.wifi.available;
    $('#bluetoothState').textContent = s.bluetooth.available ? (s.bluetooth.on ? 'ATTIVO' : 'SPENTO') : 'EXTRA'; $('#bluetoothState').className = `state-tag ${s.bluetooth.on ? 'on' : 'off'}`; $('#bluetoothToggle').classList.toggle('on',!!s.bluetooth.on); $('#bluetoothToggle').disabled = !s.bluetooth.available;
    $('#shortcutCount').textContent = `${s.shortcuts.length} disponibili`; $('#shortcutState').textContent = s.shortcuts.length ? `${s.shortcuts.length} PRONTE` : 'NESSUNA';
  }
  async function refresh(silent = false) { try { render(await api('/api/state')); } catch (error) { $('#connection').classList.add('offline'); const expired=error.message==='Sessione non autorizzata'; $('#connection span').textContent=expired?'Aggiorna link': 'Mac non raggiungibile'; if(!silent)showToast(expired?'Link scaduto: copia di nuovo il link dal menu del Mac': 'Il server non risponde: controlla Wi‑Fi e app Mac'); } }
  async function act(body, success = 'Fatto') { try { const result = await api('/api/action', body); if (result.ok === false) throw new Error(result.error || 'Comando non riuscito'); showToast(success); setTimeout(() => refresh(true), 500); } catch (error) { showToast(error.message); } }
  $('#refreshBtn').addEventListener('click', () => refresh());
  $('#volumeSlider').addEventListener('input', event => { const value = Number(event.target.value); $('#volumeValue').textContent = value; event.target.style.setProperty('--progress', `${value}%`); pendingVolume = value; clearTimeout(volumeTimer); volumeTimer = setTimeout(() => act({type:'volume',value:pendingVolume},`Volume ${pendingVolume}%`),110); });
  $('#muteBtn').addEventListener('click', () => act({type:'mute',value:!(state && state.muted)},state && state.muted ? 'Audio attivato' : 'Audio disattivato'));
  $('#outputSelect').addEventListener('change',e => act({type:'audio',deviceType:'output',name:e.target.value},`Uscita: ${e.target.value}`));
  $('#inputSelect').addEventListener('change',e => act({type:'audio',deviceType:'input',name:e.target.value},`Ingresso: ${e.target.value}`));
  const media = action => act({type:'media',action,app:state?.track?.app || 'Music'},'Comando inviato');
  $('#previousBtn').addEventListener('click',() => media('previous')); $('#nextBtn').addEventListener('click',() => media('next')); $('#playBtn').addEventListener('click',() => media('toggle'));
  $('#wifiToggle').addEventListener('click',() => act({type:'wifi',value:!state?.wifi?.on},state?.wifi?.on ? 'Wi‑Fi disattivato' : 'Wi‑Fi attivato'));
  $('#bluetoothToggle').addEventListener('click',() => { if (!state?.bluetooth?.available) return showToast('Installa blueutil sul Mac: brew install blueutil'); act({type:'bluetooth',value:!state.bluetooth.on},state.bluetooth.on ? 'Bluetooth disattivato' : 'Bluetooth attivato'); });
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
  refresh();
})();
