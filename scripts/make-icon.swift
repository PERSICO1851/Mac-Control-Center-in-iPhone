import AppKit
import Foundation

guard CommandLine.arguments.count == 2 else { fatalError("Uso: make-icon.swift <cartella-iconset>") }
let destination = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
try FileManager.default.createDirectory(at: destination, withIntermediateDirectories: true)

func color(_ red: CGFloat, _ green: CGFloat, _ blue: CGFloat, _ alpha: CGFloat = 1) -> NSColor {
    NSColor(srgbRed: red, green: green, blue: blue, alpha: alpha)
}

func render(_ pixels: Int) throws -> Data {
    let size = CGFloat(pixels)
    let image = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: image)
    NSGraphicsContext.current?.imageInterpolation = .high
    let rect = NSRect(x: size * 0.045, y: size * 0.045, width: size * 0.91, height: size * 0.91)
    let tile = NSBezierPath(roundedRect: rect, xRadius: size * 0.22, yRadius: size * 0.22)
    NSGradient(colors: [color(0.31, 0.25, 0.54), color(0.12, 0.13, 0.20), color(0.07, 0.08, 0.12)])!.draw(in: tile, angle: -55)
    color(0.82, 0.76, 1, 0.65).setStroke()
    tile.lineWidth = max(1, size * 0.009)
    tile.stroke()

    let left = size * 0.25
    let right = size * 0.75
    let rows: [(CGFloat, CGFloat)] = [(0.66, 0.39), (0.50, 0.63), (0.34, 0.47)]
    for (index, row) in rows.enumerated() {
        let y = size * row.0
        let rail = NSBezierPath()
        rail.move(to: NSPoint(x: left, y: y))
        rail.line(to: NSPoint(x: right, y: y))
        rail.lineCapStyle = .round
        rail.lineWidth = max(2, size * 0.038)
        color(0.88, 0.88, 0.95, 0.83).setStroke()
        rail.stroke()

        let knob = NSRect(x: size * row.1 - size * 0.075, y: y - size * 0.075, width: size * 0.15, height: size * 0.15)
        let circle = NSBezierPath(ovalIn: knob)
        color(0.13, 0.12, 0.19).setFill()
        circle.fill()
        let accent = [color(0.77, 0.66, 1), color(0.44, 0.83, 0.91), color(1, 0.64, 0.77)][index]
        accent.setStroke()
        circle.lineWidth = max(2, size * 0.026)
        circle.stroke()
    }
    NSGraphicsContext.restoreGraphicsState()
    return image.representation(using: .png, properties: [:])!
}

let variants: [(String, Int)] = [
    ("icon_16x16.png", 16), ("icon_16x16@2x.png", 32),
    ("icon_32x32.png", 32), ("icon_32x32@2x.png", 64),
    ("icon_128x128.png", 128), ("icon_128x128@2x.png", 256),
    ("icon_256x256.png", 256), ("icon_256x256@2x.png", 512),
    ("icon_512x512.png", 512), ("icon_512x512@2x.png", 1024)
]
for (name, pixels) in variants {
    try render(pixels).write(to: destination.appendingPathComponent(name))
}

func appendBigEndian(_ value: UInt32, to data: inout Data) {
    data.append(UInt8((value >> 24) & 0xff))
    data.append(UInt8((value >> 16) & 0xff))
    data.append(UInt8((value >> 8) & 0xff))
    data.append(UInt8(value & 0xff))
}
let iconChunks: [(String, String)] = [
    ("icp4", "icon_16x16.png"), ("icp5", "icon_32x32.png"),
    ("icp6", "icon_32x32@2x.png"), ("ic07", "icon_128x128.png"),
    ("ic08", "icon_256x256.png"), ("ic09", "icon_512x512.png"),
    ("ic10", "icon_512x512@2x.png")
]
var icns = Data("icns".utf8)
var payload = Data()
for (type, name) in iconChunks {
    let png = try Data(contentsOf: destination.appendingPathComponent(name))
    payload.append(contentsOf: type.utf8)
    appendBigEndian(UInt32(png.count + 8), to: &payload)
    payload.append(png)
}
appendBigEndian(UInt32(payload.count + 8), to: &icns)
icns.append(payload)
try icns.write(to: destination.deletingLastPathComponent().appendingPathComponent("AppIcon.icns"))
