# Mac-Control-Center-in-iPhone

Un hub web in stile Liquid Glass per controllare un Mac da iPhone sulla rete locale. L’iPhone apre una pagina in Safari: non serve installare un’app iOS né usare Sideloadly. Sul Mac gira un piccolo server Node.js.

## Requisiti

- macOS 13 o successivo consigliato
- Node.js 18+
- iPhone e Mac sulla stessa rete locale
- Safari su iPhone per l’esperienza Aggiungi a schermata Home

La schermata di primo avvio controlla e installa automaticamente i componenti Homebrew mancanti. Se vuoi installarli a mano, i comandi sono:

```sh
brew install switchaudio-osx
```

Per attivare/disattivare Bluetooth dal pannello installa `blueutil`:

```sh
brew install blueutil
```

La regolazione volume, musica, Shortcut e app funziona anche senza questi due strumenti; la selezione delle periferiche audio e il toggle Bluetooth richiedono i rispettivi pacchetti.

## Avvio

1. Scarica o clona questo repository sul Mac.
2. Per l’icona sempre disponibile nella barra dei menu, fai doppio clic su `Build Menu Bar App.command`. Il Mac richiede Xcode Command Line Tools e Node.js 18+. La prima volta potrebbe chiedere di autorizzare l’apertura. L’icona con i tre cursori compare nella barra dei menu; il server parte automaticamente. Il comando crea anche `release/Mac-Control-Center-<versione>-macOS.zip`, pronto da allegare a una release GitHub.
3. Dal menu scegli **Personalizza comandi e aspetto** per modificare app, Shortcut preferite, ordine, etichette, tema e frequenza di aggiornamento senza toccare il codice.
4. Scegli **Copia link per iPhone** e apri il link copiato in Safari sull’iPhone, sulla stessa rete Wi-Fi. Poi usa Condividi → **Aggiungi a schermata Home**.
5. L’icona del menu apre l’hub e le impostazioni, copia il link e offre il toggle **Server ON/OFF** e il riavvio.

Per avviare solo dal Terminale, fai doppio clic su `start.command` oppure esegui `npm start`; in quel caso il server resta nella finestra Terminale.

### Se l’iPhone non raggiunge il Mac

- Nel menu del Mac controlla che **Server: ON** sia selezionato.
- Collega iPhone e Mac alla stessa rete Wi-Fi. Le reti ospiti possono impedire ai dispositivi di vedersi; disattiva temporaneamente VPN o isolamento client per verificare.
- Se il Mac o il router ha cambiato rete o indirizzo, copia di nuovo il link dal menu e riaprilo su iPhone. Non usare `localhost` o `127.0.0.1` sull’iPhone.
- Se l’hub si apre ma mostra il link non valido, aggiorna il link dal menu del Mac.

Il token viene creato una volta e conservato in un file con permessi privati, così il link iPhone resta valido dopo i riavvii. Il token autorizza i comandi al Mac. Quando la pagina viene aperta dal Mac stesso, ottiene una sessione locale limitata a loopback. Trattalo come una password: non pubblicarlo e non inviare il link a persone non fidate. Il server ascolta sulla rete locale e non crea un servizio cloud. Evita reti Wi-Fi pubbliche o non fidate.

## Versioni

Le release seguono Semantic Versioning. La versione corrente è **0.2.3**; ogni aggiornamento registra le modifiche in [CHANGELOG.md](CHANGELOG.md). Per installare il bundle compilato, scarica l’archivio macOS dalla sezione [GitHub Releases](https://github.com/PERSICO1851/Mac-Control-Center-in-iPhone/releases), decomprimilo e sposta `MacControlCenter.app` in Applicazioni. Il bundle è ad-hoc firmato: al primo avvio, se macOS lo blocca, fai clic destro sull’app e scegli **Apri**.

## Funzioni

- Volume di sistema, mute e selezione di ingresso/uscita audio.
- Play/pausa, traccia precedente e successiva in Musica o Spotify.
- Apertura di app macOS selezionate.
- Esecuzione delle Shortcut create nell’app Comandi Rapidi sul Mac.
- Attivazione/disattivazione Wi-Fi e Bluetooth.
- Blocco schermo, stop, riavvio e spegnimento con conferma nell’interfaccia. Shortcut preferite appuntabili nei comandi rapidi.
- Interfaccia adattiva per iPhone, installabile nella schermata Home, con aggiornamento periodico dello stato.
- Personalizzazione da Mac via pagina locale: fino a 8 comandi rapidi, ordine, etichette, tema e frequenza di aggiornamento.
- Applet per la barra dei menu del Mac con avvio/stop, apertura hub, impostazioni e copia link iPhone.

## Permessi macOS

Al primo uso macOS potrebbe chiedere di autorizzare il controllo di Musica/Spotify, System Events o le Shortcut. Concedi solo i permessi necessari in Privacy e Sicurezza. Il blocco schermo usa la scorciatoia di sistema Ctrl+Comando+Q; se macOS nega l’automazione, usa il blocco da macOS.

La selezione delle periferiche audio e il controllo Bluetooth dipendono da `SwitchAudioSource` e `blueutil`. Il toggle Wi-Fi usa `networksetup`; macOS o la configurazione aziendale possono limitarne l’uso. Sospensione, riavvio e spegnimento possono mostrare richieste di autorizzazione di sistema.

## Note di sicurezza e privacy

Il traffico resta sulla rete locale, ma usa HTTP: chi controlla la stessa rete potrebbe osservare il link se intercetta il traffico. Usa solo una rete fidata, non configurare port forwarding e non condividere il token. Il progetto non invia telemetria né usa servizi remoti. Le Shortcut eseguite hanno gli stessi effetti e permessi che hanno quando vengono avviate sul Mac.
