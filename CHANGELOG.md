# Changelog

Le modifiche visibili agli utenti sono registrate qui. Il progetto usa Semantic Versioning.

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
