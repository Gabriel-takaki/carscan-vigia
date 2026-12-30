import Foundation

// Run outside the app with swiftc ios/App/App/TripData.swift scripts/trip-tests/main.swift.
let moving = "7E9 03 41 0D 00\r7E8 03 41 0D 29"
precondition(TripPID.speed.read(moving, pinned: nil, parked: true) == nil)
precondition(TripPID.speed.read(moving, pinned: nil)?.1 == 41)
precondition(TripPID.speed.read("010D\rSEARCHING...\r7E803410D00\r", pinned:nil, parked:true)?.1 == 0)
precondition(TripPID.speed.read("NO DATA", pinned:nil) == nil)
precondition(TripPID.speed.read("410D00\r?", pinned:nil, parked:true) == nil)
precondition(TripPID.speed.read("7E8 04 41 0D 00", pinned:nil) == nil)
precondition(TripPID.rpm.read("18 DA F1 10 04 41 0C 0F 44", pinned:nil)?.1 == 977)
precondition(TripPID.rpm.read("7E9 04 41 0C 0F 44", pinned:"7E8") == nil)
precondition(TripPID.rpm.read("410C0F44\r410C0F45", pinned:nil) == nil)
precondition(TripPID.rpm.read("410C0F", pinned:nil) == nil)
precondition(TripPID.rpm.read("410D0000", pinned:nil) == nil)
precondition(TripPID.rpm.read("X410C0F44", pinned:nil) == nil)
precondition(TripPID.rpm.read("410C0000", pinned:nil)?.1 == 0)
precondition(TripPID.flow.read("415E0014", pinned:nil)?.1 == 1)
precondition(TripPID.volts.read("414233E4", pinned:nil)?.1 == 13.284)
precondition(TripPID.coolant.read("41057B", pinned:nil)?.1 == 83)
precondition(TripPID.longTrim.read("410775", pinned:nil)?.1 == -8.59375)
precondition(String(describing: TripPID.shortTrim) == "shortTrim")

let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory:true)
defer { try? FileManager.default.removeItem(at:directory) }
let journal = try TripJournal(directory:directory)
try journal.open(vehicle:"test",label:"Test",obd:true,gps:false)
for i in 0..<54000 {
    if i == 400 { journal.gap() }
    try journal.append(ms:i*100,signal:"speed",value:0,source:"7E8",background:i>=100)
}
let trip = try journal.close(ms:5400000,interrupted:false)!
let list = try journal.list()
precondition(list.count == 1 && list.first?.count == 54000)
precondition(trip.duration == 5400000 && trip.background == 53900 && trip.drops == 1)
let data = try journal.data(trip.id)
precondition(data.split(separator:10).count == 54001)
precondition((try? journal.csv("../../other/file")) == nil)
do {
    let other = try TripJournal(directory:directory)
    try other.open(vehicle:"second",label:"Test",obd:false,gps:true)
    try other.append(ms:470,signal:"gps",value:0,source:"GPS",background:true)
    let f = try FileHandle(forWritingTo: other.csv(other.active!.id))
    try f.seekToEnd()
    try f.write(contentsOf:Data("1400,gps,0".utf8))
    try f.close()
}
let restored = try TripJournal(directory:directory).list()
precondition(restored.count == 2 && restored.first?.vehicle == "second")
precondition(restored.first?.duration == 470 && restored.first?.count == 1 && restored.first?.background == 1)
precondition(restored.first?.status == "interrupted" && restored.last?.status == "finished")
print("OBD decoding, 54,000 journal entries and interrupted trip recovery passed.")
