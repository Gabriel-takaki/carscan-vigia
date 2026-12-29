import Capacitor
import Vision

final class VigiaViewController: CAPBridgeViewController {
    #if DEBUG && VIGIA_DEVICE_TEST
    override func instanceDescriptor() -> InstanceDescriptor {
        let descriptor = super.instanceDescriptor()
        let args = ProcessInfo.processInfo.arguments
        if args.contains("--vigia-device-test") {
            descriptor.appLocation = descriptor.appLocation.appendingPathComponent("verification")
            descriptor.appStartPath = args.contains("--reopen") ? "reopen.html" : "index.html"
        }
        return descriptor
    }
    #endif

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(PlateReader())
        bridge?.registerPluginInstance(EngineAudio())
    }
}

@objc(PlateReader)
final class PlateReader: CAPPlugin, CAPBridgedPlugin {
    let identifier = "PlateReader"
    let jsName = "PlateReader"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "recognize", returnType: CAPPluginReturnPromise)
    ]

    // The caller sends an upright JPEG with metadata removed. Vision runs on device.
    @objc func recognize(_ call: CAPPluginCall) {
        guard let base64 = call.getString("image"), base64.count < 5_000_000,
              let image = Data(base64Encoded: base64) else {
            call.reject("Foto inválida.")
            return
        }
        DispatchQueue.global(qos: .userInitiated).async {
            let request = VNRecognizeTextRequest()
            request.recognitionLevel = .accurate
            request.usesLanguageCorrection = false
            do {
                try VNImageRequestHandler(data: image, options: [:]).perform([request])
                let lines = request.results?.compactMap { $0.topCandidates(1).first?.string } ?? []
                call.resolve(["lines": lines])
            } catch {
                call.reject("Não foi possível ler a placa.")
            }
        }
    }
}
