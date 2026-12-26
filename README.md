<div align="center">
  <img src="docs/control-center-preview.svg" width="100%" alt="Anteprima di Mac Control Center: audio, musica, connessioni e comandi rapidi">

  <h1>Mac Control Center</h1>
  <p><strong>Il Mac, a portata di mano.</strong><br>Un pannello personale per iPhone e Mac. Apri Safari, scansiona il QR e controlla audio, musica, app e automazioni dalla stessa rete.</p>

  <p>
    <a href="https://github.com/PERSICO1851/Mac-Control-Center-in-iPhone/releases/latest"><img src="https://img.shields.io/github/v/release/PERSICO1851/Mac-Control-Center-in-iPhone?display_name=tag&style=flat-square&color=aa92ed" alt="Ultima release"></a>
    <img src="https://img.shields.io/badge/macOS-13%2B-20242b?style=flat-square&logo=apple&logoColor=white" alt="macOS 13 o successivo">
    <img src="https://img.shields.io/badge/iPhone-Safari%20%2B%20Home%20Screen-20242b?style=flat-square&logo=safari&logoColor=white" alt="Safari su iPhone">
    <a href="LICENSE"><img src="https://img.shields.io/badge/licenza-MIT-20242b?style=flat-square" alt="Licenza MIT"></a>
  </p>

  <p><a href="https://github.com/PERSICO1851/Mac-Control-Center-in-iPhone/releases/tag/v3.0.0"><strong>Scarica Mac Control Center 3.0</strong></a> · <a href="#inizia-in-2-minuti">Guida rapida</a> · <a href="#privacy-e-sicurezza">Privacy</a> · <a href="CHANGELOG.md">Novità</a></p>
</div>

---

## Il tuo iPhone diventa il telecomando del Mac

Mac Control Center mette i comandi che usi davvero in una schermata mobile compatta. L’app per Mac tiene acceso il server locale dalla barra dei menu; l’iPhone si collega con Safari, senza account, cloud, app iOS da sideloadare o configurazione di rete manuale.

| Audio | Musica | Il tuo Mac |
| --- | --- | --- |
| Volume, mute, ingresso e uscita audio | Play, pausa, traccia precedente e successiva | Wi-Fi, Bluetooth, app, Shortcut, stop e spegnimento |

Personalizza i comandi rapidi dal Mac. Usa la modalità compatta a schermo intero quando vuoi più controlli visibili insieme. Il layout si adatta anche quando Safari su iPhone non offre l’API fullscreen.

## Inizia in 2 minuti

### 1 · Installa l’app sul Mac

Scarica **[Mac-Control-Center-3.0.0-macOS.zip](https://github.com/PERSICO1851/Mac-Control-Center-in-iPhone/releases/download/v3.0.0/Mac-Control-Center-3.0.0-macOS.zip)** dalla [release 3.0.0](https://github.com/PERSICO1851/Mac-Control-Center-in-iPhone/releases/tag/v3.0.0). Decomprimi l’archivio e sposta `MacControlCenter.app` in **Applicazioni**. Il bundle supporta Apple Silicon e Intel e richiede macOS 13 o successivo.

Al primo avvio macOS può chiedere di confermare l’apertura. Il bundle è firmato ad hoc e non notarizzato; se il sistema lo blocca, autorizzalo dalle impostazioni di Sicurezza dopo aver verificato che provenga da questa release.

### 2 · Collega l’iPhone

1. Avvia Mac Control Center dal menu della barra in alto e lascia **Server: ON**.
2. Scegli **Mostra QR per iPhone** e inquadra il codice con Fotocamera, con Mac e iPhone sulla stessa rete Wi-Fi.
3. Apri il link in Safari. Scegli **Condividi → Aggiungi a schermata Home** per tenerlo a portata di tap.

Il QR contiene una chiave privata per il tuo Mac. Usalo solo con persone e dispositivi fidati. Se preferisci, scegli **Copia link per iPhone** dal menu.

### 3 · Personalizza e usa

- **Personalizza comandi e aspetto** aggiunge app e Shortcut, cambia ordine, nomi, tema e frequenza di aggiornamento.
- **Modalità compatta** riduce lo spazio occupato dalle intestazioni; nei browser compatibili apre anche lo schermo intero.
- Il menu del Mac mostra lo stato del server, apre l’hub e la configurazione, copia il link e controlla dipendenze e connessione.

## Cosa puoi fare

- Regolare volume e mute; scegliere microfono e uscita, per esempio altoparlanti, monitor o cuffie.
- Controllare Musica o Spotify con titolo, artista, riproduzione, pausa e cambio traccia.
- Aprire le app del Mac e lanciare le Shortcut che hai già creato.
- Vedere e cambiare lo stato di Wi-Fi e Bluetooth. Il pannello mostra anche i dispositivi Bluetooth connessi quando macOS li rende disponibili.
- Bloccare, sospendere, riavviare o spegnere il Mac con conferma prima dei comandi di alimentazione.
- Usare il Mac dalla barra dei menu con server ON/OFF, collegamento QR e link copiabile.

Le preferenze restano sul Mac e non vengono cancellate aggiornando l’app.

## Bluetooth: stato e risoluzione dei problemi

Il pannello ora distingue **ATTIVO**, **SPENTO** e **N/D**: uno stato che `blueutil` non riesce a leggere non viene più mostrato come spento. Il Mac può richiedere qualche secondo dopo una modifica perché lo stato si aggiorni.

1. Apri **Impostazioni di Sistema → Bluetooth** sul Mac e controlla lo stato lì.
2. Nel menu dell’app scegli **Controlla dipendenze**. `blueutil` viene installato o aggiornato tramite Homebrew quando disponibile.
3. Se resta **N/D**, riavvia il server dal menu e riprova. Nel Terminale puoi verificare la lettura con `blueutil --power`, che deve restituire `1` oppure `0`.
4. Se la lettura funziona ma il toggle non cambia stato, controlla eventuali restrizioni di macOS o profili aziendali. Non usare `sudo blueutil`: il progetto lo esegue come utente corrente.

Per audio e selezione delle periferiche il componente è `SwitchAudioSource`. Le dipendenze si installano con Homebrew; installazione e controllo sono visibili nella schermata **Controllo iniziale**.

## Requisiti

- Mac con macOS 13+ e Node.js 18+; se manca Node.js l’app prova a installarlo tramite Homebrew.
- iPhone con Safari, collegato alla stessa rete locale del Mac.
- Homebrew per l’installazione automatica di `blueutil` e `switchaudio-osx`. I controlli base restano disponibili senza entrambe le utility.
- Per eseguire Shortcut o controllare Musica/Spotify, autorizza le richieste di automazione macOS quando compaiono.

## Installazione da sorgente

```sh
git clone https://github.com/PERSICO1851/Mac-Control-Center-in-iPhone.git
cd Mac-Control-Center-in-iPhone
```

Fai doppio clic su `Build Menu Bar App.command`. Il comando compila l’app universale e genera `release/Mac-Control-Center-<versione>-macOS.zip` per distribuire il bundle. In alternativa, per avviare solo il server:

```sh
npm start
```

Per fermarlo premi `Ctrl+C` nel Terminale. Nell’app della barra dei menu usa l’interruttore **Server: ON/OFF**.

## Privacy e sicurezza

Mac Control Center comunica solo sulla rete locale e non richiede un account. Non c’è un servizio cloud né telemetria. Il link per iPhone contiene una chiave casuale a 256 bit; Safari la salva localmente e la rimuove subito dall’indirizzo visualizzato.

La connessione usa HTTP, non HTTPS. Chi può osservare il traffico della stessa rete potrebbe leggere il link e la chiave. Collega i dispositivi solo a reti fidate, non configurare port forwarding e non condividere il QR o il link. Le Shortcut e i comandi di sistema hanno gli effetti e i permessi che macOS concede al tuo account.

## Come funziona

```mermaid
flowchart LR
  I[iPhone · Safari o Home Screen] <-->|Wi-Fi locale · chiave privata| S[Server locale sul Mac]
  S <--> A[Audio e dispositivi]
  S <--> M[Musica e Spotify]
  S <--> Q[App e Shortcut]
  S <--> C[Wi-Fi, Bluetooth e alimentazione]
  B[App menu bar] -->|Avvia, arresta, QR e configurazione| S
```

## Versioni e contributi

La versione corrente è **3.0.0**. Il progetto mantiene le preferenze esistenti e aggiorna in modo retrocompatibile gli stati aggiunti. Consulta il [changelog](CHANGELOG.md) e apri una [segnalazione](https://github.com/PERSICO1851/Mac-Control-Center-in-iPhone/issues) se un controllo del Mac non restituisce lo stato previsto.

## Licenza

Distribuito con licenza [MIT](LICENSE).
