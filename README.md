# Mac-Control-Center-in-iPhone

Un hub web in stile Liquid Glass per controllare un Mac da iPhone sulla rete locale. L’iPhone apre una pagina in Safari: non serve installare un’app iOS né usare Sideloadly. Sul Mac gira un piccolo server Node.js.

## Requisiti

- macOS 13 o successivo consigliato
- Node.js 18+
- iPhone e Mac sulla stessa rete locale
- Safari su iPhone per l’esperienza Aggiungi a schermata Home

Per scegliere ingressi e uscite audio installa il piccolo strumento open source `SwitchAudioSource`:

```sh
brew install switchaudio-osx
```

Per attivare/disattivare Bluetooth dal pannello installa `blueutil`:

```sh
brew install blueutil
```

Sono opzionali: il resto dell’hub funziona senza questi strumenti.

## Avvio

1. Scarica o clona questo repository sul Mac.
2. Fai doppio clic su `start.command` oppure, dal Terminale, esegui `npm start`.
3. La finestra del Terminale mostra un indirizzo `http://...` con un token. Aprilo in Safari sull’iPhone, sulla stessa rete Wi-Fi.
4. In Safari tocca Condividi → **Aggiungi a schermata Home**.
5. Lascia il server attivo sul Mac mentre usi il telecomando. `Ctrl+C` lo arresta.

Il token compare solo all’avvio e autorizza i comandi al Mac. Trattalo come una password: non pubblicarlo e non inviare il link a persone non fidate. Il server ascolta sulla rete locale e non crea un servizio cloud. Evita reti Wi-Fi pubbliche o non fidate.

## Funzioni

- Volume di sistema, mute e selezione di ingresso/uscita audio.
- Play/pausa, traccia precedente e successiva in Musica o Spotify.
- Apertura di app macOS selezionate.
- Esecuzione delle Shortcut create nell’app Comandi Rapidi sul Mac.
- Attivazione/disattivazione Wi-Fi e Bluetooth.
- Blocco schermo, stop, riavvio e spegnimento con conferma nell’interfaccia. Shortcut preferite appuntabili nei comandi rapidi.
- Interfaccia adattiva per iPhone, installabile nella schermata Home, con aggiornamento periodico dello stato.

## Permessi macOS

Al primo uso macOS potrebbe chiedere di autorizzare il controllo di Musica/Spotify, System Events o le Shortcut. Concedi solo i permessi necessari in Privacy e Sicurezza. Il blocco schermo usa la scorciatoia di sistema Ctrl+Comando+Q; se macOS nega l’automazione, usa il blocco da macOS.

La selezione delle periferiche audio e il controllo Bluetooth dipendono da `SwitchAudioSource` e `blueutil`. Il toggle Wi-Fi usa `networksetup`; macOS o la configurazione aziendale possono limitarne l’uso. Sospensione, riavvio e spegnimento possono mostrare richieste di autorizzazione di sistema.

## Note di sicurezza e privacy

Il traffico resta sulla rete locale, ma usa HTTP: chi controlla la stessa rete potrebbe osservare il link se intercetta il traffico. Usa solo una rete fidata, non configurare port forwarding e non condividere il token. Il progetto non invia telemetria né usa servizi remoti. Le Shortcut eseguite hanno gli stessi effetti e permessi che hanno quando vengono avviate sul Mac.
