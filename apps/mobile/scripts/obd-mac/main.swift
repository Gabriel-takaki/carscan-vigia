import AppKit
import CoreBluetooth

// Private exchange with the debug simulator. No network service or arbitrary ELM commands.
typealias Object = [String: Any]
let fm = FileManager.default
guard CommandLine.arguments.count == 2, CommandLine.arguments[1].hasSuffix("/Library/Caches/VigiaBLE") else { exit(1) }
let root = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let instance = UUID().uuidString
func get(_ name: String) -> Object? {
    guard let bytes = try? Data(contentsOf: root.appendingPathComponent(name)), bytes.count <= 4096 else { return nil }
    return (try? JSONSerialization.jsonObject(with: bytes)) as? Object
}
func put(_ name: String, _ data: Object) {
    try? JSONSerialization.data(withJSONObject: data).write(to: root.appendingPathComponent(name), options: .atomic)
}
let serial = [
    ("FFF0", "FFF1", "FFF2"), ("FFE0", "FFE1", "FFE1"), ("18F0", "2AF0", "2AF1"),
    ("6E400001-B5A3-F393-E0A9-E50E24DCCA9E", "6E400003-B5A3-F393-E0A9-E50E24DCCA9E", "6E400002-B5A3-F393-E0A9-E50E24DCCA9E")
]
let permits: Set<String> = ["ATI", "ATE0", "ATL0", "ATH0", "ATH1", "ATSP0", "010C", "010D", "0106", "0107", "0105", "0142"]
let clock = { ProcessInfo.processInfo.systemUptime }

final class Reader: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate {
    var central: CBCentralManager!
    var candidates = [String: CBPeripheral]()
    var names = [String: String]()
    var selected: CBPeripheral?
    var rx: CBCharacteristic?
    var tx: CBCharacteristic?
    var status = "Aguardando Bluetooth"
    var last = ""
    var pending: String?
    var deadline = 0.0
    var nextBeat = 0.0
    var endScan = 0.0
    var lastUse = clock()
    var buffer = ""
    var serviceIndex = 0
    var item: NSStatusItem!
    var ready = false
    var scanning = false
    var sequence = 0
    // Fixed, read-only Polo diagnostic. No user-supplied header, service or data.
    var bcmStep: String?
    var bcmResult = ""
    var restoredHeader = false
    func send(_ cmd: String) {
        guard let device = selected, ready, let write = tx else { fail("Sem conexão com o leitor."); return }
        buffer = ""
        deadline = clock() + (cmd == "010D" || cmd == "010C" ? 12 : 5)
        device.writeValue(Data((cmd + "\r").utf8), for:write,
            type:write.properties.contains(.write) ? .withResponse : .withoutResponse)
    }
    func step(_ command: String) {
        bcmStep = command
        send(command)
    }
    func handleBcm(_ cmd: String, _ raw: String) {
        let rows = raw.uppercased().components(separatedBy:.newlines)
            .map { $0.filter { !$0.isWhitespace } }.filter { !$0.isEmpty && $0 != cmd }
        switch cmd {
        case "ATDPN":
            guard rows == ["A6"] || rows == ["6"] else { finishBcm("PROTOCOL"); return }
            step("010D")
        case "010D":
            guard rows.contains("7E803410D00"), rows.allSatisfy({ $0 == "7E803410D00" || $0 == "7E903410D00" })
            else { fail("O BCM exige o Polo parado e a velocidade confirmada pelas centrais."); return }
            step("ATCRA778")
        case "ATCRA778":
            guard rows == ["OK"] else { finishBcm("FILTER"); return }
            step("ATSH70E")
        case "ATSH70E":
            if rows == ["OK"] { step("190109") }
            else { bcmResult = "HEADER"; step("ATSH7DF") }
        case "190109":
            // Number of DTCs matching testFailed or confirmedDTC. Restore the
            // adapter's functional OBD address and default acceptance filter.
            bcmResult = raw
            step("ATSH7DF")
        case "ATSH7DF":
            restoredHeader = rows == ["OK"]
            step("ATCRA")
        case "ATCRA":
            guard restoredHeader && rows == ["OK"] else {
                fail("O leitor não confirmou o retorno ao OBD2. Reinicie o adaptador antes de continuar."); return
            }
            finishBcm(bcmResult)
        default: fail("Consulta BCM inválida.")
        }
    }
    func finishBcm(_ result: String) {
        bcmStep = nil
        reply(result)
    }
    func begin() {
        put("owner.json", ["instance": instance])
        item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        item.button?.title = "VIGIA"
        let menu = NSMenu()
        menu.addItem(withTitle: "Bluetooth do simulador", action: nil, keyEquivalent: "")
        menu.addItem(withTitle: "Desconectar e sair", action: #selector(stop), keyEquivalent: "q").target = self
        item.menu = menu
        central = CBCentralManager(delegate: self, queue: .main)
        Timer.scheduledTimer(withTimeInterval: 0.035, repeats: true) { [weak self] _ in self?.tick() }
    }
    @objc func stop() {
        disconnect()
        NSApp.terminate(nil)
    }
    func info() {
        let readers = names.keys.sorted().map { ["id": $0, "name": names[$0]!] }
        put("state.json", ["instance":instance, "pid":ProcessInfo.processInfo.processIdentifier,
            "at":Date().timeIntervalSince1970 * 1000, "status":status, "readers":readers, "scanning":scanning,
            "ready":ready, "selected":selected?.identifier.uuidString ?? "", "count":sequence])
        item.button?.toolTip = status
        nextBeat = clock() + 0.65
    }
    func tick() {
        let now = clock()
        if now >= nextBeat {
            guard get("owner.json")?["instance"] as? String == instance, now-lastUse < 3600 else { stop(); return }
            info()
        }
        if scanning && now >= endScan {
            central.stopScan()
            scanning = false
            status = candidates.isEmpty ? "Nenhum leitor BLE encontrado" : "Selecione o seu leitor"
            info()
        }
        if pending != nil && now > deadline {
            if bcmStep == "190109" || bcmStep == "ATSH70E" || bcmStep == "ATCRA778" {
                bcmResult = "TIMEOUT"
                step("ATSH7DF")
            } else { fail("O leitor não respondeu a tempo.") }
        }
        // Finish restoring the adapter before accepting another request, even on cancel.
        if bcmStep != nil { return }
        if ready && pending == nil && now-lastUse > 90 { disconnect(); status = "Desconectado por inatividade"; info() }
        guard let msg = get("request.json"), let key = msg["id"] as? String, key != last,
              msg["instance"] as? String == instance, let at = msg["at"] as? Double,
              abs(Date().timeIntervalSince1970*1000 - at) < 3000, let op = msg["op"] as? String else { return }
        last = key
        lastUse = now
        if pending != nil { fail("Operação interrompida.") }
        pending = key
        deadline = now+12
        switch op {
        case "scan": scan(); reply("")
        case "close": disconnect(); status = "Desconectado"; reply("")
        case "connect":
            guard central.state == .poweredOn, let id = msg["reader"] as? String, let reader = candidates[id] else {
                fail("Busque o leitor novamente."); return
            }
            if selected == reader && ready { reply(""); return }
            disconnect()
            selected = reader
            status = "Conectando ao leitor"
            info()
            central.connect(reader)
        case "poloBcm":
            bcmResult = ""
            restoredHeader = false
            step("ATDPN")
        case "query":
            guard let cmd = msg["command"] as? String, permits.contains(cmd) else { fail("Comando inválido."); return }
            send(cmd)
        default: fail("Operação não permitida.")
        }
    }
    func reply(_ text: String, error: String = "") {
        if let id = pending { put("reply.json", ["id":id, "value":text, "error":error]) }
        pending = nil
        if text.isEmpty { info() }
    }
    func fail(_ message: String) {
        disconnect()
        status = message
        reply("", error:message)
    }
    func disconnect() {
        bcmStep = nil
        if scanning { central.stopScan(); scanning = false }
        if let device = selected { device.delegate = nil; central.cancelPeripheralConnection(device) }
        ready = false
        selected = nil
        tx = nil
        rx = nil
        buffer = ""
    }
    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        if central.state == .poweredOn { scan() }
        else { fail(central.state == .unauthorized ? "Permita o Bluetooth do VIGIA BLE no Mac." : "Bluetooth do Mac indisponível.") }
    }
    func scan() {
        guard central.state == .poweredOn else { return }
        disconnect()
        candidates.removeAll()
        names.removeAll()
        status = "Buscando leitores BLE"
        endScan = clock() + 7
        scanning = true
        central.scanForPeripherals(withServices:nil)
        info()
    }
    func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral,
                        advertisementData ad: Object, rssi RSSI: NSNumber) {
        guard scanning else { return }
        let name = ad[CBAdvertisementDataLocalNameKey] as? String ?? peripheral.name ?? ""
        let services = ad[CBAdvertisementDataServiceUUIDsKey] as? [CBUUID] ?? []
        guard name.range(of:"obd|elm327|vgate|vlink|icar|veepeak|viecar|carista|konnwei|carlink",options:[.regularExpression,.caseInsensitive]) != nil ||
            serial.contains(where: { services.contains(CBUUID(string:$0.0)) }) else { return }
        let key = peripheral.identifier.uuidString
        candidates[key] = peripheral
        names[key] = name.isEmpty ? "Leitor BLE" : name
        info()
    }
    func centralManager(_ central: CBCentralManager, didConnect p: CBPeripheral) {
        guard p == selected else { return }
        p.delegate = self
        p.discoverServices(serial.map { CBUUID(string:$0.0) })
    }
    func centralManager(_ central: CBCentralManager, didFailToConnect p: CBPeripheral, error: Error?) {
        if p == selected { fail("Não foi possível conectar ao leitor.") }
    }
    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral p: CBPeripheral, error: Error?) {
        if p == selected { fail("A conexão Bluetooth foi perdida.") }
    }
    func peripheral(_ p: CBPeripheral, didDiscoverServices error: Error?) {
        guard p == selected else { return }
        serviceIndex = 0
        nextService(p)
    }
    func nextService(_ p: CBPeripheral) {
        while serviceIndex < serial.count {
            let pair = serial[serviceIndex]
            serviceIndex += 1
            if let service = p.services?.first(where: { $0.uuid == CBUUID(string:pair.0) }) {
                p.discoverCharacteristics([CBUUID(string:pair.1),CBUUID(string:pair.2)], for:service)
                return
            }
        }
        fail("O leitor não oferece um perfil BLE compatível.")
    }
    func peripheral(_ p: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        guard p == selected, let pair = serial.first(where:{ CBUUID(string:$0.0) == service.uuid }) else { return }
        guard let input = service.characteristics?.first(where: { $0.uuid == CBUUID(string:pair.1) }),
              let output = service.characteristics?.first(where: { $0.uuid == CBUUID(string:pair.2) }),
              input.properties.contains(.notify) || input.properties.contains(.indicate),
              output.properties.contains(.write) || output.properties.contains(.writeWithoutResponse)
        else { nextService(p); return }
        rx = input
        tx = output
        p.setNotifyValue(true, for:input)
    }
    func peripheral(_ p: CBPeripheral, didUpdateNotificationStateFor c: CBCharacteristic, error: Error?) {
        guard p == selected, c == rx else { return }
        guard c.isNotifying, error == nil else { fail("Falha ao abrir o canal BLE."); return }
        ready = true
        status = "Canal BLE conectado"
        reply("")
    }
    func peripheral(_ p: CBPeripheral, didWriteValueFor c: CBCharacteristic, error: Error?) {
        if p == selected && error != nil { fail("Falha de envio ao adaptador.") }
    }
    func peripheral(_ p: CBPeripheral, didUpdateValueFor c: CBCharacteristic, error: Error?) {
        guard p == selected, c == rx, pending != nil, let bytes = c.value else { return }
        buffer += String(decoding:bytes,as:UTF8.self)
        guard error == nil, buffer.utf8.count <= 4096 else { fail("Resposta BLE inválida."); return }
        if let prompt = buffer.firstIndex(of:">") {
            sequence += 1
            let answer = String(buffer[..<prompt])
            buffer = ""
            if let cmd = bcmStep { handleBcm(cmd, answer) }
            else { reply(answer) }
        }
    }
}
let app = NSApplication.shared
let reader = Reader()
reader.begin()
app.run()
