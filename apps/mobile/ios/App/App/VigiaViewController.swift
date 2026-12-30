import Capacitor
import Vision
import CoreMotion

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
        bridge?.registerPluginInstance(VigiaTrip())
        bridge?.registerPluginInstance(VigiaMotion())
    }
}

@objc(VigiaMotion)
final class VigiaMotion: CAPPlugin, CAPBridgedPlugin {
    let identifier = "VigiaMotion"
    let jsName = "VigiaMotion"
    let pluginMethods: [CAPPluginMethod] = ["environment", "start", "sample", "stop"].map {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }
    private let manager = CMMotionManager()

    @objc func environment(_ call: CAPPluginCall) {
        #if targetEnvironment(simulator) && DEBUG
        let panel = ProcessInfo.processInfo.arguments.contains("--vigia-rpm")
        call.resolve(["simulator": true, "openPanel": panel])
        #else
        call.resolve(["simulator": false, "openPanel": false])
        #endif
    }

    @objc func start(_ call: CAPPluginCall) {
        guard manager.isDeviceMotionAvailable else { call.resolve(["available": false]); return }
        manager.deviceMotionUpdateInterval = 0.05
        manager.startDeviceMotionUpdates()
        call.resolve(["available": true])
    }

    @objc func sample(_ call: CAPPluginCall) {
        guard let motion = manager.deviceMotion, manager.isDeviceMotionActive,
              ProcessInfo.processInfo.systemUptime - motion.timestamp < 0.4 else { call.resolve(); return }
        let a = motion.userAcceleration
        call.resolve(["x": a.x * 9.80665, "y": a.y * 9.80665, "z": a.z * 9.80665])
    }

    @objc func stop(_ call: CAPPluginCall) {
        manager.stopDeviceMotionUpdates()
        call.resolve()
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
