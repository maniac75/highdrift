// swift tools/kofi-qr.swift app/kofi-qr.png
// Draws the Ko-fi link as a QR code (macOS Core Image), then reads it back to check it.
import AppKit
import CoreImage
import Vision

let link = "https://ko-fi.com/maniac75"
let out = URL(fileURLWithPath: CommandLine.arguments[1])

let filter = CIFilter(name: "CIQRCodeGenerator")!
filter.setValue(link.data(using: .utf8), forKey: "inputMessage")
filter.setValue("M", forKey: "inputCorrectionLevel")
let code = filter.outputImage!.transformed(by: CGAffineTransform(scaleX: 8, y: 8))
let cg = CIContext().createCGImage(code, from: code.extent)!
let png = NSBitmapImageRep(cgImage: cg).representation(using: .png, properties: [:])!
try! png.write(to: out)

let request = VNDetectBarcodesRequest()
try! VNImageRequestHandler(cgImage: cg).perform([request])
let read = request.results?.first?.payloadStringValue ?? ""
print(read == link ? "ok \(link) \(cg.width)px" : "MISMATCH: \(read)")
exit(read == link ? 0 : 1)
