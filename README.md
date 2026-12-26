<div align="center">
  <img src="https://raw.githubusercontent.com/PERSICO1851/Mac-Control-Center-in-iPhone/main/docs/control-center-preview.svg" width="100%" alt="Mac Control Center interface preview">

  <h1>Mac Control Center</h1>
  <p><strong>Your Mac, one tap away.</strong><br>Control audio, music, apps, shortcuts, connectivity, and power from your iPhone.</p>

  <p><a href="https://github.com/PERSICO1851/Mac-Control-Center-in-iPhone/releases/latest"><img src="https://img.shields.io/github/v/release/PERSICO1851/Mac-Control-Center-in-iPhone?display_name=tag&style=flat-square&color=aa92ed" alt="Latest release"></a> <img src="https://img.shields.io/badge/macOS-13%2B-20242b?style=flat-square&logo=apple&logoColor=white" alt="macOS 13 or later"> <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-20242b?style=flat-square" alt="MIT license"></a></p>

  <p><a href="https://github.com/PERSICO1851/Mac-Control-Center-in-iPhone/releases/latest"><strong>Download for macOS</strong></a> · <a href="#quick-start">Quick start</a> · <a href="#features">Features</a> · <a href="#privacy">Privacy</a></p>
</div>

---

## Your iPhone becomes a Mac remote

Mac Control Center runs a small local server on your Mac and gives you a responsive control surface in iPhone Safari. Pair with a QR code from the Mac menu bar, then add the page to your Home Screen. No iOS sideloading, account, cloud service, or manual address setup.

### Quick start

1. Download the latest macOS archive from [Releases](https://github.com/PERSICO1851/Mac-Control-Center-in-iPhone/releases/latest), unzip it, and move **MacControlCenter.app** to Applications.
2. Open the app from the macOS menu bar and turn **Server** on.
3. Choose **Show QR for iPhone**, scan it with Camera, and open the link in Safari. Keep both devices on the same trusted Wi-Fi network.
4. In Safari, use **Share → Add to Home Screen** for a one-tap launch.

macOS may ask you to approve the app on first launch. This release is ad-hoc signed and not notarized. The universal app supports Apple Silicon and Intel Macs running macOS 13 or later.

## Features

- Adjust output volume and mute. Choose audio input and output devices. Control display brightness when macOS and the display support it.
- Control Apple Music or Spotify: play, pause, previous, and next.
- Open Mac apps and run your existing Shortcuts. Pin and reorder favourites from Mac settings.
- Check or toggle Wi-Fi and Bluetooth. Bluetooth reports **On**, **Off**, or **Unavailable** instead of guessing.
- Lock, sleep, restart, or shut down the Mac, with a confirmation before power actions.
- Capture an on-demand Mac screenshot and view it in the iPhone hub. macOS Screen Recording permission is required.
- Start and stop the local server from the menu bar; pair with a QR code.
- Switch the hub between Italian and English. Choose a compact layout for a denser screen. On iPhone, add the hub to the Home Screen and open it as a web app to hide Safari’s browser chrome.

## First-run permissions

For the screenshot preview, approve **Screen & System Audio Recording** for Mac Control Center under **System Settings → Privacy & Security**. The app captures only when you tap the screenshot button; each image is held in memory for the request and a temporary file is removed after capture.


The setup page checks dependencies and includes a guided macOS permissions section. Approve **System Events** under **System Settings → Privacy & Security → Automation** for shutdown, restart, and sleep. For **Lock**, enable Mac Control Center under **Privacy & Security → Accessibility**. macOS controls these permissions; the app cannot grant them silently. If macOS does not show a prompt, open the relevant pane from the setup page and enable the app there.

## Bluetooth and responsiveness

Bluetooth power and connected-device queries can take several seconds while macOS wakes its Bluetooth service. Mac Control Center now gives `blueutil` more time to finish rather than terminating it mid-query (which caused “Received abort signal”). Refresh after a change if the system status has not settled yet. The control uses `blueutil` installed with Homebrew.

## Requirements

- macOS 13 or later and Node.js 18 or later.
- iPhone Safari and a trusted shared local network.
- Homebrew for automatic installation of `blueutil`, `SwitchAudioSource`, and `brightness`. Core controls remain available if optional utilities are missing.
- macOS approval for System Events and Accessibility actions described above.

## Build from source

```sh
git clone https://github.com/PERSICO1851/Mac-Control-Center-in-iPhone.git
cd Mac-Control-Center-in-iPhone
```

Double-click `Build Menu Bar App.command` to compile the universal menu bar app and create a release archive. To run just the server in a terminal:

```sh
npm start
```

Brightness support depends on the display. The Homebrew `brightness` utility cannot control every monitor; the hub shows the control as unavailable when it cannot read the main display.

## Privacy

The server is reachable on the local network and uses a random 256-bit pairing token. Settings and the token are stored locally on the Mac. There is no account, cloud relay, or telemetry. A screenshot is captured only after your tap, returned to the authenticated iPhone session, and its temporary Mac file is immediately deleted. A screenshot is captured only after your tap, returned to the authenticated iPhone session, and its temporary Mac file is immediately deleted. The pairing link uses HTTP, so only pair and use the app on networks you trust. Do not configure port forwarding or share the QR code.

## Architecture

```mermaid
flowchart LR
  I[iPhone Safari] <-->|Local Wi-Fi and pairing token| S[Mac local server]
  S --> A[Audio and media]
  S --> Q[Apps and Shortcuts]
  S --> C[Wi-Fi, Bluetooth, and power]
  M[macOS menu bar app] -->|Start, stop, pair, configure| S
```

## License

[MIT](LICENSE). See [CHANGELOG](CHANGELOG.md) for version history.
