# Changelog

## 3.2.1 — 2026-12-26

- Corretto lo stato Server ON/OFF nella barra menu: ora verifica la raggiungibilità effettiva del server locale e recupera il token dalla sessione loopback.
- Conservato il token nel `start_url` del manifest PWA, così l’aggiunta alla schermata Home di iPhone apre la sessione corretta.
- Aggiunto lo spegnimento autenticato del server esistente, anche quando non è stato avviato dall’applet corrente.

## 3.2.0 — 2026-12-26

- Replaced text-matching language changes with stable translation keys. Italian/English now switches in place and updates the complete dashboard, including the hero, volume labels, accessibility names, dialogs, and dynamic states.
- Reworked the control surfaces with a more consistent Liquid Glass treatment and subtle material depth.
- Full-screen now uses the Fullscreen API where supported. iPhone Safari shows clear Add to Home Screen steps instead of pretending that a compact layout hides Safari chrome.
- Added an authenticated Mac screenshot preview that captures only on request, uses a private temporary directory, and returns the image over the local session. Screen Recording permission is required.
- Added display brightness status and control through Homebrew `brightness`, with an unavailable state for displays the utility cannot control.


## 3.2.0 — 2026-12-26

- Replaced text-matching language changes with stable translation keys. Italian/English now switches in place and updates the complete dashboard, including the hero, volume labels, accessibility names, dialogs, and dynamic states.
- Reworked the control surfaces with a more consistent Liquid Glass treatment and subtle material depth.
- Full-screen now uses the Fullscreen API where supported. iPhone Safari shows clear Add to Home Screen steps instead of pretending that a compact layout hides Safari chrome.
- Added a Mac screenshot preview that captures only on request, uses a temporary file, and returns it over the authenticated local session. Screen Recording permission is required.
- Added display brightness status and control through Homebrew `brightness`, with an unavailable state for displays the utility cannot control.


## 3.1.0 — 2026-12-26

- Added a guided System Events permission check during setup and direct links to macOS Automation and Accessibility settings.
- Kept Bluetooth commands alive long enough for macOS Bluetooth services to respond; avoid turning a slow reply into “Received abort signal.”
- Reworked the hub with a macOS-inspired material surface, clearer control grouping, a responsive layout, and a refined volume slider.
- Added an Italian/English language switch and translated the README into English. Fixed the README preview URL.


Le modifiche visibili agli utenti sono registrate qui. Il progetto usa Semantic Versioning.

## 3.0.0 — 2026-12-26

- Riorganizzato il pannello: Wi-Fi e Bluetooth ora condividono una sezione con stati più leggibili, pulsanti touch da 44 px e dettagli sui dispositivi Bluetooth connessi.
- Corretto il rilevamento Bluetooth: parser per `1/0`, `on/off` e booleani, fallback tra installazioni Homebrew e stato **N/D** quando la lettura non è affidabile.
- Aggiunto il nome del Mac collegato, per riconoscerlo subito dal telefono.
- Aggiunto il collegamento iPhone tramite QR direttamente dalla barra dei menu.
- Rifinita la modalità compatta e fullscreen, con uscita sincronizzata quando si chiude lo schermo intero.
- Ridotto il blur ai pannelli di controllo, migliorati leggibilità, target touch, safe area e comportamento al tocco.
- Aggiornata la guida con installazione, collegamento QR, privacy, Bluetooth e architettura dell’app.
- Conservati API e preferenze esistenti: l’aggiornamento non richiede una nuova configurazione.

## 0.2.3 — 2026-12-26

- Corretto il layout mobile sui viewport da 393 px: audio in colonna singola, griglia sistema a due colonne, selettori leggibili e pulsante Automazioni senza sovrapposizioni.
- Aggiunta modalità compatta con tentativo di schermo intero e fallback automatico per Safari su iPhone.
- Disegnata un’icona coordinata con tre controlli audio per l’app Mac e per l’installazione web su iPhone.
- Preparato il bundle `.app` firmato localmente e il relativo archivio ZIP per GitHub Releases.

## 0.2.2 — 2026-12-26

- Corretto il falso stato offline causato da un riferimento UI mancante; separati errori di rete ed errori di rendering.
- Reso coerente lo stato della connessione, con polling non sovrapposto, timeout e banner di recupero.
- Disattivati i comandi quando il Mac è offline e riattivati al ripristino della sessione.
- Migliorati leggibilità, target touch, focus da tastiera, riduzione trasparenza e animazioni di riproduzione.
- Aggiornata la pagina di configurazione con controlli touch e annunci accessibili.

## 0.2.1 — 2026-12-26

- Aggiunto un interruttore Server ON/OFF nella barra menu del Mac.
- Mantenuto il token tra i riavvii e corretto il rilevamento dell’indirizzo Wi-Fi per il collegamento iPhone.
- Chiariti gli errori di collegamento quando il token è scaduto o il server non risponde.

## 0.2.0 — 2026-12-26

- Aggiunta applet nella barra dei menu per avviare e fermare il server, aprire hub e impostazioni e copiare il link per iPhone.
- Aggiunta pagina di personalizzazione su Mac per app e Shortcut preferite, ordine, etichette, tema e frequenza di aggiornamento.
- Spostata la configurazione sul Mac in `~/Library/Application Support/MacControlCenter/config.json` con permessi privati.
- Aggiunte rilevazione delle app installate e persistenza delle preferenze tra le sessioni.
- Migliorata la gestione della versione applicativa e aggiornata l’interfaccia per il tema Dawn.
- Aggiunta autenticazione locale loopback per aprire configurazione e pannello dipendenze dal Mac, senza mettere il token nell’URL.

## 0.1.0 — 2026-12-26

- Prima versione dell’hub web mobile e del server locale macOS.
- Controlli per volume, audio, media, app, Shortcut, rete e alimentazione.
