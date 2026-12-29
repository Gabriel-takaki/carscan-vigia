// Encode the private preview URL on the Mac, without sending it to a third party.
import AppKit
import CoreImage.CIFilterBuiltins

let qr = CIFilter.qrCodeGenerator()
qr.message = Data(CommandLine.arguments[1].utf8)
qr.correctionLevel = "M"
let code = qr.outputImage!.transformed(by: CGAffineTransform(scaleX: 6, y: 6))
let bounds = code.extent.insetBy(dx: -24, dy: -24)
let image = code.composited(over: CIImage(color: .white)).cropped(to: bounds)
let context = CIContext()
let output = URL(fileURLWithPath: CommandLine.arguments[2])
try context.writePNGRepresentation(of: image, to: output, format: .RGBA8, colorSpace: CGColorSpaceCreateDeviceRGB())
let decoded = CIDetector(ofType: CIDetectorTypeQRCode, context: context)?.features(in: image).first as? CIQRCodeFeature
guard decoded?.messageString == CommandLine.arguments[1] else { exit(1) }
print("QR verificado em " + output.path)
