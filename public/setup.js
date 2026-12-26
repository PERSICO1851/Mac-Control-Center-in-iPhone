(() => {
  const $=s=>document.querySelector(s);
  const tokenParam=new URLSearchParams(location.search).get('token');
  if(tokenParam){localStorage.setItem('mcc-token',tokenParam);history.replaceState({},'',location.pathname);}
  let token=localStorage.getItem('mcc-token')||'', checked=false;const headers={Authorization:`Bearer ${token}`};const localHost=['127.0.0.1','localhost','::1'].includes(location.hostname);
  let timer=0, busy=false;
  async function ensureSession(){if(checked)return;checked=true;if(localHost){try{const r=await fetch('/api/local-session',{cache:'no-store'});if(r.ok){const d=await r.json();token=d.token;localStorage.setItem('mcc-token',token);headers.Authorization=`Bearer ${token}`;}}catch{}}}
  async function load(){if(busy)return;busy=true;try{await ensureSession();let r=await fetch('/api/dependencies',{headers,cache:'no-store'});if(r.status===401&&localHost){checked=false;await ensureSession();r=await fetch('/api/dependencies',{headers,cache:'no-store'});}const d=await r.json();if(!r.ok)throw Error(d.error||'Controllo non riuscito');render(d);}catch(e){$('#headline').textContent='Controllo non riuscito';$('#message').textContent='Apri questa schermata dal link locale generato dal Mac.';$('#message').classList.add('error');$('#spinner').classList.add('done');}finally{busy=false;}}
  function item(name,detail,status,symbol){const row=document.createElement('div');row.className='dependency-item';const icon=document.createElement('span');icon.className='dependency-icon';icon.textContent=symbol;const copy=document.createElement('span');copy.className='dependency-copy';const title=document.createElement('strong');title.textContent=name;const sub=document.createElement('small');sub.textContent=detail;copy.append(title,sub);const state=document.createElement('span');state.className=`dependency-state ${status?'ready':'pending'}`;state.textContent=status?'✓':'…';row.append(icon,copy,state);return row;}
  function render(d){const list=$('#dependencyList');list.replaceChildren();list.append(item('Node.js',d.node.installed?`${d.node.version} · richiesto 18+`:'non trovato',d.node.installed,'⌘'),item('Homebrew',d.homebrew.installed?'gestore pacchetti pronto':'non installato',d.homebrew.installed,'⌂'),item('Selezione audio',d.audio.installed?'SwitchAudioSource pronto':'SwitchAudioSource mancante',d.audio.installed,'♫'),item('Bluetooth',d.bluetooth.installed?'blueutil pronto':'blueutil mancante',d.bluetooth.installed,'ᛒ'));
    const running=d.install.status==='running', missing=!d.audio.installed||!d.bluetooth.installed;
    $('#spinner').classList.toggle('done',!running);$('#headline').textContent=running?'Installazione in corso…':missing?'Mancano alcuni componenti':'Tutto pronto';
    const message=d.install.message||'Il controllo iniziale è terminato.';$('#message').textContent=message;$('#message').classList.toggle('error',['blocked','error'].includes(d.install.status));
    $('#retryButton').hidden=!(missing&&d.homebrew.installed&&!running);if(!running&&d.install.status==='done'&&!missing)$('#headline').textContent='Tutto pronto';
  }
  $('#retryButton').addEventListener('click',async()=>{try{await ensureSession();await fetch('/api/dependencies/install',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:'{}'});await load();}catch(e){$('#message').textContent=e.message;}});
  load();timer=setInterval(load,2500);window.addEventListener('pagehide',()=>clearInterval(timer));
})();
