import Foundation

// No bridge-supplied PID or vehicle address. Keep each signal on a single responder.
enum TripPID: String, CaseIterable {
    case speed = "010D", rpm = "010C", load = "0104", coolant = "0105"
    case volts = "0142", shortTrim = "0106", longTrim = "0107", intake = "010F"
    case throttle = "0111", pressure = "010B", flow = "015E"

    static let cycle: [TripPID] = [.rpm,.speed,.load, .rpm,.speed,.coolant,
        .rpm,.speed,.volts, .rpm,.speed,.shortTrim, .rpm,.speed,.longTrim,
        .rpm,.speed,.intake, .rpm,.speed,.throttle, .rpm,.speed,.pressure, .rpm,.speed,.flow]

    static func lines(_ command: String, _ response: String) -> [String] {
        response.uppercased().components(separatedBy: .newlines).compactMap { line in
            var row = line.filter { !$0.isWhitespace }
            if row.hasPrefix("SEARCHING...") { row.removeFirst(12) }
            return row.isEmpty || row == command ? nil : row
        }
    }

    func read(_ response: String, pinned: String?, parked: Bool = false) -> (String, Double)? {
        var candidates = [String: Double]()
        for line in Self.lines(rawValue, response) {
            guard let (source, value) = parse(line) else {
                if parked { return nil }
                continue
            }
            if parked && value != 0 { return nil }
            if let old = candidates[source], old != value { return nil }
            candidates[source] = value
        }
        if let pinned { return candidates[pinned].map { (pinned, $0) } }
        for id in ["7E8", "18DAF110"] {
            if let value = candidates[id] { return (id, value) }
        }
        guard candidates.count == 1, let pair = candidates.first else { return nil }
        return (pair.key, pair.value)
    }

    private func parse(_ line: String) -> (String, Double)? {
        var row = line
        if row.count > 30 { return nil }
        let n = row.hasPrefix("18DA") ? 8 : (row.filter { $0 != ":" }.count % 2 == 1 ? 3 : 0)
        let source = n == 0 ? "OBD" : String(row.prefix(n))
        guard n == 0 || (source.count == n && source.allSatisfy(\.isHexDigit) &&
            (n != 3 || source.first! <= "7")) else { return nil }
        row.removeFirst(n)
        if n > 0 && row.first == ":" { row.removeFirst() }
        guard row.count % 2 == 0, row.count <= 16, row.allSatisfy(\.isHexDigit) else { return nil }
        var bytes = [UInt8]()
        while !row.isEmpty {
            guard let byte = UInt8(row.prefix(2), radix: 16) else { return nil }
            bytes.append(byte)
            row.removeFirst(2)
        }
        let size = self == .rpm || self == .volts || self == .flow ? 4 : 3
        if bytes.first == UInt8(size) && bytes.count > size {
            bytes = Array(bytes.dropFirst().prefix(size))
        } else if n != 0 { return nil }
        guard bytes.count == size, bytes[0] == 0x41, bytes[1] == UInt8(rawValue.suffix(2), radix: 16) else { return nil }
        let a = Double(bytes[2]), word = a * 256 + Double(bytes.last!)
        switch self {
        case .speed, .pressure: return (source, a)
        case .rpm: return (source, word / 4)
        case .coolant, .intake: return (source, a - 40)
        case .volts: return (source, word / 1000)
        case .shortTrim, .longTrim: return (source, (a - 128) * 100 / 128)
        case .load, .throttle: return (source, a * 100 / 255)
        case .flow: return (source, word / 20)
        }
    }
}

struct TripInfo: Codable {
    let id: String
    let vehicle: String
    let label: String
    let start: Int64
    let obd: Bool
    let gps: Bool
    var duration = 0
    var count = 0
    var drops = 0
    var background = 0
    var status = "recording"

    var json: [String: Any] {
        ["id":id, "vehicle":vehicle, "label":label, "start":start, "obd":obd, "gps":gps,
         "duration":duration, "count":count, "drops":drops, "background":background, "status":status]
    }
}

// One append-only file per trip. A partial last line after interruption is ignored.
// No VIN, location coordinates, audio or adapter identifier are stored.
final class TripJournal {
    static let header = "ms,signal,value,source,segment,background\n"
    let directory: URL
    private var file: FileHandle?
    private var lastSync = 0
    private(set) var active: TripInfo?

    init(directory: URL) throws {
        self.directory = directory
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        #if os(iOS)
        var dir = directory
        var flags = URLResourceValues()
        flags.isExcludedFromBackup = true
        try dir.setResourceValues(flags)
        #endif
        for var trip in try list() where trip.status == "recording" {
            let rows = try data(trip.id).split(separator: 10).dropFirst()
            trip.count = rows.count
            if let last = rows.last, let ms = Int(String(decoding: last.prefix { $0 != 44 }, as: UTF8.self)) {
                trip.duration = ms
            }
            trip.background = rows.filter { $0.last == 49 }.count
            if let last = rows.last {
                let cols = String(decoding: last, as: UTF8.self).split(separator: ",")
                if cols.count == 6 { trip.drops = Int(cols[4]) ?? trip.drops }
            }
            trip.status = "interrupted"
            try save(trip)
        }
    }

    private func url(_ id: String, _ ext: String) -> URL {
        directory.appendingPathComponent(id).appendingPathExtension(ext)
    }

    private func save(_ trip: TripInfo) throws {
        let data = try JSONEncoder().encode(trip)
        try data.write(to: url(trip.id,"json"), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }

    func list() throws -> [TripInfo] {
        try FileManager.default.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)
            .filter { $0.pathExtension == "json" }.compactMap { path -> TripInfo? in
                guard let trip = try? JSONDecoder().decode(TripInfo.self, from: Data(contentsOf: path)),
                      UUID(uuidString: trip.id)?.uuidString == trip.id,
                      path.lastPathComponent == trip.id + ".json" else { return nil }
                return trip
            }.sorted { $0.start > $1.start }
    }

    func csv(_ id: String) throws -> URL {
        guard let key = UUID(uuidString: id), key.uuidString == id else { throw CocoaError(.fileReadInvalidFileName) }
        return url(id, "csv")
    }

    func data(_ id: String) throws -> Data {
        let bytes = try Data(contentsOf: csv(id))
        guard let end = bytes.lastIndex(of: 10) else { return Data() }
        return bytes[...end]
    }

    func open(vehicle: String, label: String, obd: Bool, gps: Bool) throws {
        guard active == nil else { throw CocoaError(.fileWriteFileExists) }
        let trip = TripInfo(id: UUID().uuidString, vehicle: vehicle, label: label,
                            start: Int64(Date().timeIntervalSince1970 * 1000), obd: obd, gps: gps)
        let path = try csv(trip.id)
        try Data(Self.header.utf8).write(to: path, options: [.completeFileProtectionUntilFirstUserAuthentication])
        let handle = try FileHandle(forWritingTo: path)
        try handle.seekToEnd()
        try save(trip)
        active = trip
        file = handle
        lastSync = 0
    }

    func gap() { active?.drops += 1 }

    func append(ms: Int, signal: String, value: Double, source: String, background: Bool) throws {
        guard let file, let trip = active, value.isFinite, ms >= trip.duration else { throw CocoaError(.fileWriteUnknown) }
        let line = "\(ms),\(signal),\(value),\(source),\(trip.drops),\(background ? 1 : 0)\n"
        try file.write(contentsOf: Data(line.utf8))
        active?.duration = ms
        active?.count += 1
        if background { active?.background += 1 }
        if ms - lastSync >= 3000 { try file.synchronize(); lastSync = ms }
    }

    func close(ms: Int, interrupted: Bool) throws -> TripInfo? {
        guard var trip = active else { return nil }
        defer { try? file?.close(); file = nil; active = nil }
        try file?.synchronize()
        trip.status = interrupted ? "interrupted" : "finished"
        trip.duration = max(ms, trip.duration)
        try save(trip)
        return trip
    }
}
