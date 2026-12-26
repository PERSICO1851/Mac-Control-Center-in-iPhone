import AppKit
import CoreImage
import CoreImage.CIFilterBuiltins
import Foundation

@main
final class MacControlCenterStatusApp: NSObject, NSApplicationDelegate {
    private var statusItem: NSStatusItem!
    private var serverProcess: Process?
    private var bootstrapProcess: Process?
    private var statusProbeTimer: Timer?
    private var statusProbeInFlight = false
    private var serverReachable = false
    private var token = ""
    private let port = 8787
    private var lastStatus = "Server fermo"
    private var lastError: String?

    private var serverFolder: URL {
        Bundle.main.resourceURL!.appendingPathComponent("Server", isDirectory: true)
    }

    static func main() {
        let app = NSApplication.shared
        let delegate = MacControlCenterStatusApp()
        app.delegate = delegate
        app.setActivationPolicy(.accessory)
        delegate.applicationDidFinishLaunching(Notification(name: NSApplication.didFinishLaunchingNotification))
        app.run()
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        guard statusItem == nil else { return }
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        if let button = statusItem.button {
            button.image = NSImage(systemSymbolName: "slider.horizontal.3", accessibilityDescription: "Mac Control Center")
            button.toolTip = "Mac Control Center"
        }
        rebuildMenu()
        startServer()
        statusProbeTimer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in
            self?.probeServer()
        }
        probeServer()
    }

    private var isRunning: Bool { serverProcess?.isRunning == true || serverReachable }
    private var isStarting: Bool { bootstrapProcess?.isRunning == true }

    private func rebuildMenu() {
        let menu = NSMenu()
        let status = NSMenuItem(title: isRunning ? "Mac Control Center · attivo" : lastStatus, action: nil, keyEquivalent: "")
        status.isEnabled = false
        menu.addItem(status)
        if let error = lastError {
            let item = NSMenuItem(title: error, action: nil, keyEquivalent: "")
            item.isEnabled = false
            menu.addItem(item)
        }
        menu.addItem(.separator())
        menu.addItem(makeItem("Apri hub sul Mac", #selector(openHub), enabled: isRunning))
        menu.addItem(makeItem("Personalizza comandi e aspetto", #selector(openSettings), enabled: isRunning))
        menu.addItem(makeItem("Controlla dipendenze", #selector(openSetup), enabled: isRunning))
        menu.addItem(makeItem("Copia link per iPhone", #selector(copyPhoneLink), enabled: isRunning))
        menu.addItem(makeItem("Mostra QR per iPhone", #selector(showPhoneQR), enabled: isRunning))
        menu.addItem(.separator())
        let powerItem = makeItem(isRunning ? "Server: ON · clicca per spegnere" : (isStarting ? "Server: avvio…" : "Server: OFF · clicca per avviare"), #selector(toggleServer), enabled: !isStarting)
        powerItem.state = isRunning ? .on : .off
        menu.addItem(powerItem)
        if isRunning { menu.addItem(makeItem("Riavvia server", #selector(restartServer))) }
        menu.addItem(.separator())
        menu.addItem(makeItem("Esci", #selector(quitApp), key: "q"))
        statusItem.menu = menu
    }

    private func probeServer() {
        guard !statusProbeInFlight else { return }
        statusProbeInFlight = true
        guard let url = URL(string: "http://127.0.0.1:\(port)/api/local-session") else { statusProbeInFlight = false; return }
        URLSession.shared.dataTask(with: url) { [weak self] data, response, _ in
            DispatchQueue.main.async {
                guard let self else { return }
                self.statusProbeInFlight = false
                let reachable = (response as? HTTPURLResponse)?.statusCode == 200 && data != nil
                if reachable, let data,
                   let payload = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                   let serverToken = payload["token"] as? String,
                   serverToken.range(of: "^[a-f0-9]{64}$", options: .regularExpression) != nil,
                   serverToken != self.token {
                    self.token = serverToken
                    self.persistToken(serverToken)
                }
                guard reachable != self.serverReachable else { return }
                self.serverReachable = reachable
                if reachable {
                    self.lastStatus = self.serverProcess?.isRunning == true ? "Server attivo · porta \(self.port)" : "Server attivo · già in esecuzione"
                    self.lastError = nil
                } else if self.serverProcess?.isRunning != true {
                    self.lastStatus = "Server fermo"
                }
                self.rebuildMenu()
            }
        }.resume()
    }

    private func persistToken(_ value: String) {
        let support = FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent("Library/Application Support/MacControlCenter", isDirectory: true)
        let file = support.appendingPathComponent("remote-token")
        try? FileManager.default.createDirectory(at: support, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        try? (value + "\n").write(to: file, atomically: true, encoding: .utf8)
        try? FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: file.path)
    }

    private func makeItem(_ title: String, _ action: Selector, enabled: Bool = true, key: String = "") -> NSMenuItem {
        let item = NSMenuItem(title: title, action: action, keyEquivalent: key)
        item.target = self
        item.isEnabled = enabled
        return item
    }

    private func startServer() {
        guard !isRunning, !isStarting else { return }
        guard let node = ["/opt/homebrew/bin/node", "/usr/local/bin/node", "/usr/bin/node"].first(where: { FileManager.default.isExecutableFile(atPath: $0) }) else {
            installNodeWithHomebrew()
            return
        }
        let serverFile = serverFolder.appendingPathComponent("server.js")
        guard FileManager.default.fileExists(atPath: serverFile.path) else {
            lastStatus = "File server mancanti"
            lastError = "Ricostruisci l’app dal repository con Build Menu Bar App.command."
            rebuildMenu()
            return
        }
        token = loadOrCreateToken()
        let child = Process()
        child.executableURL = URL(fileURLWithPath: node)
        child.arguments = [serverFile.path]
        child.currentDirectoryURL = serverFolder
        child.environment = ProcessInfo.processInfo.environment.merging(["PORT": "\(port)", "MCC_TOKEN": token]) { _, new in new }
        child.standardOutput = FileHandle.nullDevice
        child.standardError = FileHandle.nullDevice
        child.terminationHandler = { [weak self] _ in
            DispatchQueue.main.async {
                guard self?.serverProcess === child else { return }
                self?.serverProcess = nil
                self?.lastStatus = "Server fermo"
                self?.rebuildMenu()
            }
        }
        do {
            try child.run()
            serverProcess = child
            lastStatus = "Attivo sulla rete locale · porta \(port)"
            lastError = nil
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { [weak self] in self?.openSetup() }
        } catch {
            serverProcess = nil
            lastStatus = "Avvio non riuscito"
            lastError = error.localizedDescription
        }
        rebuildMenu()
    }


    private func installNodeWithHomebrew() {
        guard let brew = ["/opt/homebrew/bin/brew", "/usr/local/bin/brew"].first(where: { FileManager.default.isExecutableFile(atPath: $0) }) else {
            lastStatus = "Node.js e Homebrew richiesti"
            lastError = "Installa Homebrew dal sito ufficiale, poi riapri l’app."
            rebuildMenu()
            return
        }
        lastStatus = "Installazione automatica di Node.js…"
        lastError = nil
        let child = Process()
        child.executableURL = URL(fileURLWithPath: brew)
        child.arguments = ["install", "node"]
        child.standardOutput = FileHandle.nullDevice
        child.standardError = FileHandle.nullDevice
        child.terminationHandler = { [weak self] process in
            DispatchQueue.main.async {
                guard let self, self.bootstrapProcess === child else { return }
                self.bootstrapProcess = nil
                if process.terminationStatus == 0 {
                    self.lastStatus = "Node.js pronto · avvio server"
                    self.lastError = nil
                    self.startServer()
                } else {
                    self.lastStatus = "Installazione Node.js non riuscita"
                    self.lastError = "Controlla Homebrew e riprova dal menu."
                    self.rebuildMenu()
                }
            }
        }
        do { try child.run(); bootstrapProcess = child; rebuildMenu() }
        catch { lastStatus = "Installazione non riuscita"; lastError = error.localizedDescription; rebuildMenu() }
    }

    @objc private func toggleServer() { if isRunning { stopServer() } else { startServer() } }

    @objc private func restartServer() {
        stopServer()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [weak self] in self?.startServer() }
    }

    private func loadOrCreateToken() -> String {
        let support = FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent("Library/Application Support/MacControlCenter", isDirectory: true)
        let file = support.appendingPathComponent("remote-token")
        try? FileManager.default.createDirectory(at: support, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        if let existing = try? String(contentsOf: file, encoding: .utf8) {
            let value = existing.trimmingCharacters(in: .whitespacesAndNewlines)
            if value.range(of: "^[a-fA-F0-9]{64}$", options: .regularExpression) != nil { return value }
        }
        let value = UUID().uuidString.replacingOccurrences(of: "-", with: "") + UUID().uuidString.replacingOccurrences(of: "-", with: "")
        try? (value + "\n").write(to: file, atomically: true, encoding: .utf8)
        try? FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: file.path)
        return value
    }

    @objc private func stopServer() {
        guard let child = serverProcess, child.isRunning else {
            serverProcess = nil
            guard serverReachable, let url = URL(string: "http://127.0.0.1:\(port)/api/server/stop") else {
                serverReachable = false
                lastStatus = "Server fermo"
                rebuildMenu()
                return
            }
            var request = URLRequest(url: url)
            request.httpMethod = "POST"
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            URLSession.shared.dataTask(with: request) { [weak self] _, response, _ in
                DispatchQueue.main.async {
                    guard let self else { return }
                    self.serverReachable = (response as? HTTPURLResponse)?.statusCode != 200
                    self.lastStatus = self.serverReachable ? "Arresto non riuscito" : "Server fermo"
                    self.rebuildMenu()
                }
            }.resume()
            lastStatus = "Arresto server…"
            rebuildMenu()
            return
        }
        serverProcess = nil
        serverReachable = false
        child.terminate()
        lastStatus = "Server fermo"
        rebuildMenu()
    }

    @objc private func openHub() {
        guard let url = URL(string: "http://127.0.0.1:\(port)/?token=\(token)") else { return }
        NSWorkspace.shared.open(url)
    }

    @objc private func openSetup() {
        guard let url = URL(string: "http://127.0.0.1:\(port)/setup?token=\(token)") else { return }
        NSWorkspace.shared.open(url)
    }

    @objc private func openSettings() {
        guard let url = URL(string: "http://127.0.0.1:\(port)/settings?token=\(token)") else { return }
        NSWorkspace.shared.open(url)
    }

    @objc private func copyPhoneLink() {
        let address = localAddress()
        guard address != "127.0.0.1" else {
            lastStatus = "Wi-Fi non connesso"
            lastError = "Connetti il Mac alla rete Wi-Fi che userai su iPhone, poi ricopia il link."
            rebuildMenu()
            return
        }
        guard let url = URL(string: "http://\(address):\(port)/?token=\(token)") else { return }
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(url.absoluteString, forType: .string)
        lastStatus = "Link iPhone copiato"
        rebuildMenu()
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.2) { [weak self] in
            guard let self, self.isRunning else { return }
            self.lastStatus = "Attivo sulla rete locale · porta \(self.port)"
            self.rebuildMenu()
        }
    }

    @objc private func showPhoneQR() {
        let address = localAddress()
        guard address != "127.0.0.1" else {
            lastStatus = "Wi-Fi non connesso"
            lastError = "Connetti il Mac alla rete, poi riprova a mostrare il QR."
            rebuildMenu()
            return
        }
        var components = URLComponents()
        components.scheme = "http"
        components.host = address
        components.port = port
        components.queryItems = [URLQueryItem(name: "token", value: token)]
        guard let link = components.url else { return }
        let generator = CIFilter.qrCodeGenerator()
        generator.message = Data(link.absoluteString.utf8)
        generator.correctionLevel = "H"
        guard let output = generator.outputImage else { return }
        let scaledOutput = output.transformed(by: CGAffineTransform(scaleX: 9, y: 9))
        guard let cgImage = CIContext().createCGImage(scaledOutput, from: scaledOutput.extent) else { return }
        let imageView = NSImageView(frame: NSRect(x: 0, y: 0, width: 252, height: 252))
        imageView.image = NSImage(cgImage: cgImage, size: imageView.frame.size)
        imageView.imageScaling = .scaleProportionallyUpOrDown
        imageView.imageAlignment = .alignCenter
        let alert = NSAlert()
        alert.messageText = "Collega il tuo iPhone"
        alert.informativeText = "Sulla stessa rete Wi-Fi, apri Fotocamera e inquadra il codice. Il link contiene la chiave privata del tuo Mac."
        alert.accessoryView = imageView
        alert.addButton(withTitle: "Copia link")
        alert.addButton(withTitle: "Chiudi")
        if alert.runModal() == .alertFirstButtonReturn { copyPhoneLink() }
    }

    private func localAddress() -> String {
        let hardware = runText("/usr/sbin/networksetup", ["-listallhardwareports"])
        let wifiBlock = hardware.components(separatedBy: "\n\n").first { $0.range(of: "Hardware Port: (Wi-Fi|AirPort)", options: .regularExpression) != nil } ?? ""
        if let range = wifiBlock.range(of: "Device: [A-Za-z0-9]+", options: .regularExpression) {
            let iface = String(wifiBlock[range].dropFirst("Device: ".count))
            let address = runText("/usr/sbin/ipconfig", ["getifaddr", iface]).trimmingCharacters(in: .whitespacesAndNewlines)
            if !address.isEmpty { return address }
        }
        for iface in ["en0", "en1", "en2"] {
            let address = runText("/usr/sbin/ipconfig", ["getifaddr", iface]).trimmingCharacters(in: .whitespacesAndNewlines)
            if !address.isEmpty { return address }
        }
        return "127.0.0.1"
    }

    private func runText(_ path: String, _ arguments: [String]) -> String {
        let task = Process()
        task.executableURL = URL(fileURLWithPath: path)
        task.arguments = arguments
        let pipe = Pipe()
        task.standardOutput = pipe
        task.standardError = FileHandle.nullDevice
        do {
            try task.run()
            let data = pipe.fileHandleForReading.readDataToEndOfFile()
            task.waitUntilExit()
            return task.terminationStatus == 0 ? (String(data: data, encoding: .utf8) ?? "") : ""
        } catch { return "" }
    }

    @objc private func quitApp() {
        stopServer()
        NSApplication.shared.terminate(nil)
    }
}
