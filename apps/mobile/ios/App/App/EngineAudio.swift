import AVFoundation
import Capacitor
import UIKit

// All state changes, including device interruptions, are serialized on the main queue.
@objc(EngineAudio)
final class EngineAudio: CAPPlugin, CAPBridgedPlugin, AVAudioRecorderDelegate {
    let identifier = "EngineAudio"
    let jsName = "EngineAudio"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "authorize", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "begin", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise)
    ]

    private let session = AVAudioSession.sharedInstance()
    private var recorder: AVAudioRecorder?
    private var captureID = ""
    private var startedAt: Double = 0
    private var stopped = false
    private var preview = false
    private var previous: (AVAudioSession.Category, AVAudioSession.Mode, AVAudioSession.CategoryOptions)?

    override func load() {
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(inactive), name: UIApplication.willResignActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(interrupted(_:)), name: AVAudioSession.interruptionNotification, object: session)
        center.addObserver(self, selector: #selector(routeChanged), name: AVAudioSession.routeChangeNotification, object: session)
    }

    @objc func authorize(_ call: CAPPluginCall) {
        let reply: (Bool) -> Void = { allowed in
            DispatchQueue.main.async {
                // The system permission sheet can still be dismissing at callback time.
                self.resolvePermission(call, allowed: allowed, remaining: 20)
            }
        }
        if #available(iOS 17, *) {
            AVAudioApplication.requestRecordPermission(completionHandler: reply)
        } else {
            session.requestRecordPermission(reply)
        }
    }

    private func resolvePermission(_ call: CAPPluginCall, allowed: Bool, remaining: Int) {
        if allowed && UIApplication.shared.applicationState == .inactive && remaining > 0 {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) {
                self.resolvePermission(call, allowed: allowed, remaining: remaining - 1)
            }
        } else {
            call.resolve(["allowed": allowed])
        }
    }

    @objc func begin(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard UIApplication.shared.applicationState == .active,
                  let id = call.getString("id"),
                  id.range(of: "^[0-9a-fA-F-]{32,36}$", options: .regularExpression) != nil,
                  self.recorder == nil else {
                call.reject("Não foi possível iniciar o microfone.")
                return
            }
            let files = FileManager.default
            var destination: URL?
            do {
                let library = try files.url(for: .libraryDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
                var folder = library.appendingPathComponent("NoCloud/VigiaAudio", isDirectory: true)
                try files.createDirectory(at: folder, withIntermediateDirectories: true)
                var values = URLResourceValues()
                values.isExcludedFromBackup = true
                try folder.setResourceValues(values)
                let url = folder.appendingPathComponent(id + ".m4a")
                guard !files.fileExists(atPath: url.path) else {
                    call.reject("Já existe áudio para este check-up.")
                    return
                }
                destination = url
                self.previous = (self.session.category, self.session.mode, self.session.categoryOptions)
                try self.session.setCategory(.record, mode: .measurement)
                try self.session.setActive(true)
                guard let mic = self.session.availableInputs?.first(where: { $0.portType == .builtInMic }) else {
                    throw RecordingError.unavailable
                }
                try self.session.setPreferredInput(mic)
                let writer = try AVAudioRecorder(url: url, settings: [
                    AVFormatIDKey: kAudioFormatMPEG4AAC,
                    AVSampleRateKey: 44100,
                    AVNumberOfChannelsKey: 1,
                    AVEncoderBitRateKey: 96000
                ])
                writer.delegate = self
                self.preview = call.getBool("preview") ?? false
                guard writer.prepareToRecord(), self.usingPhoneMic,
                      writer.record(forDuration: self.preview ? 5 : 180) else {
                    throw RecordingError.unavailable
                }
                self.startedAt = Date().timeIntervalSince1970 * 1000
                self.captureID = id
                self.recorder = writer
                self.stopped = false
                call.resolve()
            } catch {
                self.releaseSession()
                if let url = destination { try? files.removeItem(at: url) }
                call.reject("Microfone do iPhone indisponível. Confira a entrada de áudio e o espaço livre.")
            }
        }
    }

    private enum RecordingError: Error { case unavailable }

    private var usingPhoneMic: Bool {
        session.currentRoute.inputs.first?.portType == .builtInMic
    }

    private func releaseSession() {
        guard let (category, mode, options) = previous else { return }
        previous = nil
        try? session.setActive(false, options: .notifyOthersOnDeactivation)
        try? session.setCategory(category, mode: mode, options: options)
    }

    // Retain the closed file until the acquisition layer decides to keep or discard it.
    private func stopEarly() {
        guard let writer = recorder, !stopped else { return }
        stopped = true
        if writer.isRecording { writer.stop() }
        releaseSession()
        notifyListeners("stopped", data: ["id": captureID])
    }

    @objc private func inactive() { stopEarly() }

    @objc private func interrupted(_ note: Notification) {
        guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
              raw == AVAudioSession.InterruptionType.began.rawValue else { return }
        DispatchQueue.main.async { self.stopEarly() }
    }

    @objc private func routeChanged() {
        DispatchQueue.main.async {
            if !self.usingPhoneMic { self.stopEarly() }
        }
    }

    func audioRecorderDidFinishRecording(_ recorder: AVAudioRecorder, successfully flag: Bool) {
        if self.recorder === recorder { stopEarly() }
    }

    func audioRecorderEncodeErrorDidOccur(_ recorder: AVAudioRecorder, error: Error?) {
        if self.recorder === recorder { stopEarly() }
    }

    @objc func finish(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let writer = self.recorder, self.captureID == call.getString("id") else {
                call.reject("Gravação não encontrada.")
                return
            }
            self.recorder = nil
            writer.delegate = nil
            if !self.stopped { writer.stop() }
            self.releaseSession()
            let url = writer.url
            guard call.getBool("keep") == true else {
                try? FileManager.default.removeItem(at: url)
                call.resolve()
                return
            }
            do {
                let file = try AVAudioFile(forReading: url)
                let rate = file.fileFormat.sampleRate
                guard rate > 0, file.length > 0 else { throw RecordingError.unavailable }
                call.resolve([
                    "startedMs": self.startedAt,
                    "durationMs": Double(file.length) * 1000 / rate,
                    "sampleRate": rate,
                    "interrupted": self.stopped && !self.preview
                ])
            } catch {
                try? FileManager.default.removeItem(at: url)
                call.reject("Não foi possível finalizar o arquivo de áudio.")
            }
        }
    }
}
