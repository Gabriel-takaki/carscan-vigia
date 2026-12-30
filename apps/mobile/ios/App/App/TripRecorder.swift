import Capacitor
import CoreBluetooth
import CoreLocation
import CoreMotion
import UIKit

@objc(VigiaTrip)
final class VigiaTrip: CAPPlugin, CAPBridgedPlugin {
    let identifier = "VigiaTrip"
    let jsName = "VigiaTrip"
    let pluginMethods: [CAPPluginMethod] = ["state", "begin", "finish", "history", "read", "share"].map {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }

    @objc func state(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            var result = TripEngine.shared.state()
            #if DEBUG
            result["open"] = ProcessInfo.processInfo.arguments.contains("--vigia-trip")
            #endif
            #if targetEnvironment(simulator)
            result["simulator"] = true
            #endif
            call.resolve(result)
        }
    }

    @objc func begin(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            #if targetEnvironment(simulator)
            call.reject("A viagem exige um iPhone físico.")
            #else
            let engine = TripEngine.shared
            guard !engine.busy, UIApplication.shared.applicationState == .active,
                  let vehicle = call.getString("vehicle"), !vehicle.isEmpty,
                  let label = call.getString("label"), !label.isEmpty,
                  call.getBool("parked") == true else {
                call.reject("Confirme o veículo e o estacionamento antes de iniciar.")
                return
            }
            let gps = call.getBool("gps") == true
            let adapter = call.getString("adapter")
            let uuid = adapter.flatMap { UUID(uuidString: $0) }
            guard uuid != nil || (adapter == nil && gps), engine.store != nil else {
                call.reject("Confira o leitor e o espaço disponível no iPhone.")
                return
            }
            engine.begin(vehicle: vehicle, label: label, adapter: uuid, gps: gps)
            call.resolve(engine.state())
            #endif
        }
    }

    @objc func finish(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let engine = TripEngine.shared
            let saved = engine.stop()
            var result = engine.state()
            if let saved { result["trip"] = saved.json }
            call.resolve(result)
        }
    }

    @objc func history(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let rows = try? TripEngine.shared.store?.list() else {
                call.reject("Não foi possível abrir o histórico de viagens.")
                return
            }
            call.resolve(["trips": rows.filter { $0.status != "recording" && $0.count > 0 }.map(\.json)])
        }
    }

    @objc func read(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let id = call.getString("id"), !TripEngine.shared.busy,
                  let url = try? TripEngine.shared.store?.csv(id) else {
                call.reject("Viagem indisponível.")
                return
            }
            let offset = max(0, call.getInt("offset") ?? 0)
            DispatchQueue.global(qos: .userInitiated).async {
                do {
                    let handle = try FileHandle(forReadingFrom: url)
                    defer { try? handle.close() }
                    try handle.seek(toOffset: UInt64(offset))
                    let limit = 256 * 1024
                    let chunk = try handle.read(upToCount: limit) ?? Data()
                    let size = chunk.lastIndex(of: 10).map { $0 + 1 } ?? 0
                    let csv = String(decoding: chunk.prefix(size), as: UTF8.self)
                    call.resolve(["csv": csv, "next": chunk.count == limit && size > 0 ? offset + size : 0])
                } catch { call.reject("Erro ao ler as amostras desta viagem.") }
            }
        }
    }

    @objc func share(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let presenter = self.bridge?.viewController, let id = call.getString("id"),
                  !TripEngine.shared.busy, let url = try? TripEngine.shared.store?.csv(id),
                  FileManager.default.fileExists(atPath: url.path) else {
                call.reject("Arquivo indisponível.")
                return
            }
            let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = presenter.view
            sheet.popoverPresentationController?.sourceRect = presenter.view.bounds
            presenter.present(sheet, animated: true)
            call.resolve()
        }
    }
}

// The process owns the stream. WebKit just polls for a compact, recent snapshot.
// All callbacks and journal writes share the main queue, including under screen lock.
private final class TripEngine: NSObject, CLLocationManagerDelegate, CBCentralManagerDelegate, CBPeripheralDelegate {
    static let shared = TripEngine()
    let store: TripJournal? = {
        guard let root = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask).first else { return nil }
        return try? TripJournal(directory: root.appendingPathComponent("NoCloud/VigiaTrips", isDirectory: true))
    }()
    private(set) var busy = false
    private var message = ""
    private var vehicle = "", label = ""
    private var adapter: UUID?
    private var gps = false
    private var location: CLLocationManager?
    private let motion = CMMotionManager()
    private var lastMotion = -500
    private var recent = [String: [[Double]]]()
    private var started = 0.0
    private var now: Double { ProcessInfo.processInfo.systemUptime }
    private var elapsed: Int { store?.active == nil ? 0 : max(0, Int((now - started) * 1000)) }
    private var timer: Timer?
    private var deadline: Double = 0
    private var central: CBCentralManager?
    private var reader: CBPeripheral?
    private var rx: CBCharacteristic?, tx: CBCharacteristic?
    private var buffer = "", pending = ""
    private var setup = [String]()
    private var index = 0, failures = 0
    private var sources = [TripPID: String]()
    private var misses = [TripPID: Int]()
    private var reconnectAt: Double?
    private var lastSent = 0.0

    func state() -> [String: Any] {
        var result: [String: Any] = ["busy": busy, "message": message, "label": label,
            "vehicle": vehicle, "elapsed": elapsed, "recent": recent, "obd": adapter != nil, "gps": gps]
        if let trip = store?.active { result["trip"] = trip.json }
        return result
    }

    func begin(vehicle: String, label: String, adapter: UUID?, gps: Bool) {
        self.vehicle = vehicle
        self.label = label
        self.adapter = adapter
        self.gps = gps
        busy = true
        sources.removeAll()
        recent.removeAll()
        lastMotion = -500
        message = "Preparando sensores…"
        deadline = now + 60
        timer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in self?.tick() }
        if gps {
            let manager = CLLocationManager()
            location = manager
            manager.activityType = .automotiveNavigation
            manager.desiredAccuracy = kCLLocationAccuracyBest
            manager.pausesLocationUpdatesAutomatically = false
            manager.showsBackgroundLocationIndicator = true
            manager.delegate = self
            locationManagerDidChangeAuthorization(manager)
        } else { connect() }
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard busy, manager === location else { return }
        switch manager.authorizationStatus {
        case .notDetermined:
            message = "Permita a localização para usar o GPS."
            manager.requestWhenInUseAuthorization()
        case .authorizedAlways, .authorizedWhenInUse:
            guard !manager.allowsBackgroundLocationUpdates else { return }
            manager.allowsBackgroundLocationUpdates = true
            manager.startUpdatingLocation()
            if adapter != nil { connect() }
            else {
                message = "Aguardando velocidade GPS com o carro parado…"
                deadline = now + 60
            }
        default: gpsDenied()
        }
    }

    private func gpsDenied() {
        if store?.active != nil && adapter != nil {
            location?.stopUpdatingLocation()
            location = nil
            gps = false
        } else {
            stop("GPS indisponível. Autorize Localização nos Ajustes ou use só o OBD2.")
        }
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        if manager === location, (error as? CLError)?.code == .denied { gpsDenied() }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard busy, manager === location, let point = locations.last,
              point.sourceInformation?.isSimulatedBySoftware != true,
              abs(point.timestamp.timeIntervalSinceNow) < 3,
              point.horizontalAccuracy >= 0, point.horizontalAccuracy <= 50 else { return }
        let valid = point.speed >= 0 && point.speedAccuracy >= 0 && point.speedAccuracy <= 5
        if store?.active == nil {
            guard adapter == nil, valid else { return }
            guard point.speed < 1.5 else { stop("Estacione antes de iniciar a viagem."); return }
            guard open() else { return }
            message = "Gravando pelo iPhone"
        }
        if valid { record("gps", point.speed * 3.6, "GPS") }
        if point.verticalAccuracy >= 0 && point.verticalAccuracy <= 30 { record("altitude", point.altitude, "GPS") }
    }

    private func open() -> Bool {
        do {
            try store?.open(vehicle: vehicle, label: label, obd: adapter != nil, gps: gps)
            started = now
            if motion.isDeviceMotionAvailable {
                motion.deviceMotionUpdateInterval = 0.1
                motion.startDeviceMotionUpdates()
            }
            return true
        } catch { stop("Erro ao criar o arquivo da viagem. Confira o espaço livre."); return false }
    }

    private func record(_ key: String, _ value: Double, _ source: String) {
        guard let store, store.active != nil, value.isFinite else { return }
        let ms = elapsed
        do {
            try store.append(ms: ms, signal: key, value: value, source: source,
                             background: UIApplication.shared.applicationState == .background)
            var points = recent[key] ?? []
            points.append([Double(ms), value])
            recent[key] = Array(points.suffix(32))
            if ms - lastMotion >= 500, let sample = motion.deviceMotion, abs(now - sample.timestamp) < 0.4 {
                lastMotion = ms
                let a = sample.userAcceleration
                record("motion", sqrt(a.x*a.x + a.y*a.y + a.z*a.z) * 9.80665, "iPhone")
            }
        } catch { stop("A gravação foi interrompida. Verifique o armazenamento do iPhone.") }
    }

    @discardableResult func stop(_ reason: String = "") -> TripInfo? {
        busy = false
        message = reason
        timer?.invalidate()
        timer = nil
        location?.stopUpdatingLocation()
        location?.delegate = nil
        location = nil
        motion.stopDeviceMotionUpdates()
        disconnect()
        reconnectAt = nil
        recent.removeAll()
        do { return try store?.close(ms: elapsed, interrupted: !reason.isEmpty) }
        catch { message = "Falha ao fechar a viagem. Verifique o espaço e reabra o VIGIA."; return nil }
    }

    private func tick() {
        guard busy else { return }
        if let at = reconnectAt {
            if now >= at { connect() }
        } else if now > deadline {
            if adapter == nil {
                if store?.active == nil { stop("Sem velocidade GPS confiável. Teste ao ar livre, com localização precisa.") }
            } else { lost("O leitor não respondeu. Confira a ignição e feche outros apps OBD2.") }
        }
    }

    private func disconnect() {
        reader?.delegate = nil
        central?.delegate = nil
        if let reader { central?.cancelPeripheralConnection(reader) }
        reader = nil
        central = nil
        rx = nil
        tx = nil
        pending = ""
        buffer = ""
    }

    private func lost(_ problem: String) {
        guard busy else { return }
        if store?.active == nil { stop(problem); return }
        disconnect()
        store?.gap()
        message = "OBD2 sem sinal · reconectando"
        reconnectAt = now + 3
    }

    private func connect() {
        reconnectAt = nil
        deadline = now + 15
        if store?.active == nil { message = "Conectando ao OBD2…" }
        central = CBCentralManager(delegate: self, queue: .main)
    }

    func centralManagerDidUpdateState(_ manager: CBCentralManager) {
        guard busy, manager === central, let adapter else { return }
        if manager.state == .resetting || manager.state == .unknown { return }
        guard manager.state == .poweredOn else { lost("Bluetooth indisponível. Confira os Ajustes."); return }
        guard let peripheral = manager.retrievePeripherals(withIdentifiers: [adapter]).first else {
            lost("Leitor não encontrado. Faça a busca novamente.")
            return
        }
        reader = peripheral
        peripheral.delegate = self
        manager.connect(peripheral, options: nil)
    }

    private let profiles = [
        ["FFF0","FFF1","FFF2"], ["FFE0","FFE1","FFE1"], ["18F0","2AF0","2AF1"],
        ["1","3","2"].map { "6E40000" + $0 + "-B5A3-F393-E0A9-E50E24DCCA9E" }
    ].map { $0.map { CBUUID(string: $0) } }

    func centralManager(_ manager: CBCentralManager, didConnect peripheral: CBPeripheral) {
        guard manager === central, peripheral === reader else { return }
        peripheral.discoverServices(profiles.map { $0[0] })
    }

    func centralManager(_ manager: CBCentralManager, didFailToConnect peripheral: CBPeripheral, error: Error?) {
        if manager === central { lost("Falha na conexão. Feche outros apps que usam o OBD2.") }
    }

    func centralManager(_ manager: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral, error: Error?) {
        if manager === central { lost("O adaptador foi desconectado.") }
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: Error?) {
        guard peripheral === reader else { return }
        guard let service = profiles.compactMap({ profile in
            peripheral.services?.first { $0.uuid == profile[0] }
        }).first else { lost("Perfil Bluetooth incompatível."); return }
        peripheral.discoverCharacteristics(nil, for: service)
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        guard peripheral === reader else { return }
        guard let profile = profiles.first(where: { $0[0] == service.uuid }),
              let input = service.characteristics?.first(where: { $0.uuid == profile[1] }),
              let output = service.characteristics?.first(where: { $0.uuid == profile[2] }),
              !input.properties.intersection([.notify,.indicate]).isEmpty,
              !output.properties.intersection([.write,.writeWithoutResponse]).isEmpty else {
            lost("O leitor não oferece um canal serial compatível."); return
        }
        rx = input
        tx = output
        peripheral.setNotifyValue(true, for: input)
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateNotificationStateFor characteristic: CBCharacteristic, error: Error?) {
        guard peripheral === reader, characteristic === rx else { return }
        guard characteristic.isNotifying else { lost("O leitor não ativou notificações."); return }
        setup = ["ATI","ATE0","ATL0","ATH1","ATSP0","010D"]
        index = 0
        failures = 0
        misses.removeAll()
        send(setup.removeFirst())
    }

    private func send(_ command: String) {
        guard let reader, let tx, pending.isEmpty else { return }
        pending = command
        lastSent = now
        deadline = now + (command == "010D" ? 14 : 6)
        reader.writeValue(Data((command + "\r").utf8), for: tx,
                          type: tx.properties.contains(.write) ? .withResponse : .withoutResponse)
    }

    func peripheral(_ peripheral: CBPeripheral, didWriteValueFor characteristic: CBCharacteristic, error: Error?) {
        if peripheral === reader && error != nil { lost("Falha na comunicação com o leitor.") }
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateValueFor characteristic: CBCharacteristic, error: Error?) {
        guard peripheral === reader, characteristic === rx, !pending.isEmpty else { return }
        guard error == nil, let data = characteristic.value,
              let fragment = String(data: data, encoding: .ascii), buffer.count + fragment.count < 4096 else {
            lost("Resposta inválida do leitor."); return
        }
        buffer += fragment
        guard let prompt = buffer.firstIndex(of: ">") else { return }
        let reply = String(buffer[..<prompt])
        let command = pending
        pending = ""
        buffer = ""
        if !setup.isEmpty {
            let lines = TripPID.lines(command, reply)
            if command == "ATI" {
                guard lines.contains(where: { $0.hasPrefix("ELM327") || $0.hasPrefix("OBDLINK") ||
                    $0.hasPrefix("STN") || $0.hasPrefix("VLINKER") }) else {
                    stop("O aparelho não se identificou como leitor ELM compatível."); return
                }
            } else if !lines.contains("OK") {
                lost("O leitor recusou a configuração OBD2."); return
            }
            if setup.first == "010D" && store?.active == nil { message = "Conferindo velocidade zero na central…" }
            send(setup.removeFirst())
            return
        }
        guard let pid = TripPID(rawValue: command) else { return }
        let initial = store?.active == nil
        if let (source, value) = pid.read(reply, pinned: sources[pid], parked: initial) {
            guard !initial || (pid == .speed && open()) else { return }
            sources[pid] = source
            misses[pid] = 0
            failures = 0
            message = "OBD2 conectado"
            record(String(describing: pid), value, source)
        } else if initial {
            stop("A central não confirmou 0 km/h. Confira o carro estacionado e a ignição.")
            return
        } else {
            misses[pid, default: 0] += 1
            failures += 1
            if failures >= 9 { lost("Sem resposta da central."); return }
        }
        // Prioritize speed and RPM. Drop unresponsive optional PIDs. At most ten queries/s.
        let cycle = TripPID.cycle
        var next: TripPID
        repeat {
            next = cycle[index]
            index = (index + 1) % cycle.count
        } while next != .speed && next != .rpm && (misses[next] ?? 0) >= 3
        let commandToSend = next.rawValue
        let delay = max(0, lastSent + 0.1 - now)
        if delay == 0 { send(commandToSend) }
        else {
            DispatchQueue.main.asyncAfter(deadline: .now() + delay) { [weak self] in
                guard let self, self.rx === characteristic else { return }
                self.send(commandToSend)
            }
        }
    }
}
