import Foundation

/// What the app and its widgets share: one small summary the app writes, and the ticks made on a widget until the app has taken them.
enum HQStore {
    static let group = "group.com.example.infall"   // change this together with the bundle id
    private static var box: UserDefaults { UserDefaults(suiteName: group) ?? .standard }

    struct Habit: Codable, Hashable { var id: String; var label: String; var done: Bool }
    struct Water: Codable, Hashable { var have: Int; var need: Int }
    struct Countdown: Codable, Hashable { var t: String; var date: String }
    /// Today's line-up in the app: how far along it is, and the stop you're on. `habit` is set when that stop can be ticked from a widget.
    struct Line: Codable, Hashable { var done: Int; var all: Int; var text: String; var habit: String }
    struct Summary: Codable, Hashable {
        var level = 0, into = 0, need = 1, streak = 0, xp = 0, bar = 40
        var name = "", day = ""
        var dailies: [Habit] = [], dates: [Countdown] = [], water = Water(have: 0, need: 8)
        var line: Line?

        init() {}
        init(from decoder: Decoder) throws {           // a field that is missing keeps its empty value
            let c = try decoder.container(keyedBy: CodingKeys.self)
            func get<T: Decodable>(_ k: CodingKeys, _ d: T) -> T { (try? c.decodeIfPresent(T.self, forKey: k)) ?? d }
            level = get(.level, 0); into = get(.into, 0); need = max(1, get(.need, 1)); streak = get(.streak, 0); xp = get(.xp, 0); bar = max(1, get(.bar, 40))
            name = get(.name, ""); day = get(.day, ""); dailies = get(.dailies, []); dates = get(.dates, []); water = get(.water, Water(have: 0, need: 8))
            line = (try? c.decodeIfPresent(Line.self, forKey: .line)) ?? nil
        }
    }
    struct Ticks: Codable { var day = ""; var done: [String] = []; var water = 0 }

    static func today(_ now: Date = Date()) -> String {
        let c = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: now)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }
    static func write(json: String) { box.set(Data(json.utf8), forKey: "summary") }
    static func ticks(_ now: Date = Date()) -> Ticks {
        guard let d = box.data(forKey: "ticks"), let t = try? JSONDecoder().decode(Ticks.self, from: d), t.day == today(now) else { return Ticks(day: today(now)) }
        return t
    }
    private static func save(_ t: Ticks) { if let d = try? JSONEncoder().encode(t) { box.set(d, forKey: "ticks") } }

    /// The summary as it stands now: a new day starts empty, and ticks still waiting for the app already count.
    static func read(_ now: Date = Date()) -> Summary {
        var s = Summary()
        if let d = box.data(forKey: "summary"), let v = try? JSONDecoder().decode(Summary.self, from: d) { s = v }
        if s.day != today(now) { s.dailies = s.dailies.map { Habit(id: $0.id, label: $0.label, done: false) }; s.water.have = 0; s.xp = 0; s.line = nil }
        let t = ticks(now), before = s.dailies.filter(\.done).map(\.id)
        s.dailies = s.dailies.map { Habit(id: $0.id, label: $0.label, done: $0.done || t.done.contains($0.id)) }
        if let l = s.line, !t.done.isEmpty {             // a stop ticked on the widget has moved on, and the app says what comes after it
            let extra = t.done.filter { id in !(before.contains(id)) }.count
            s.line = extra == 0 ? l : Line(done: min(l.all, l.done + extra), all: l.all, text: t.done.contains(l.habit) ? "" : l.text, habit: t.done.contains(l.habit) ? "" : l.habit)
        }
        s.water.have = max(s.water.have, t.water)
        return s
    }
    static func tick(_ id: String) { var t = ticks(); if !t.done.contains(id) { t.done.append(id) }; save(t) }
    static func drink() { var t = ticks(); t.water = min(20, read().water.have + 1); save(t) }
    static func take() -> Ticks { let t = ticks(); box.removeObject(forKey: "ticks"); return t }
}
