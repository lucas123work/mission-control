import AppIntents
import SwiftUI
import WidgetKit

// MARK: - Taps

struct TickHabit: AppIntent {
    static var title: LocalizedStringResource = "Tick a habit"
    static var isDiscoverable = false
    @Parameter(title: "Habit") var id: String
    init() {}
    init(id: String) { self.id = id }
    func perform() async throws -> some IntentResult { HQStore.tick(id); return .result() }
}

struct AddWater: AppIntent {
    static var title: LocalizedStringResource = "Add a glass of water"
    func perform() async throws -> some IntentResult { HQStore.drink(); WidgetCenter.shared.reloadAllTimelines(); return .result() }
}

// MARK: - Time

struct Entry: TimelineEntry { let date: Date; let s: HQStore.Summary }

/// One entry for each part of the day, and the first of tomorrow, so the widgets change by themselves.
struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry { Entry(date: Date(), s: Provider.sample) }
    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        let s = HQStore.read()
        completion(Entry(date: Date(), s: context.isPreview && s.dailies.isEmpty ? Provider.sample : s))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        let now = Date(), cal = Calendar.current, start = cal.startOfDay(for: now), tomorrow = cal.date(byAdding: .day, value: 1, to: start) ?? now.addingTimeInterval(86_400)
        let times = [now] + [9, 12, 17, 21].compactMap { cal.date(bySettingHour: $0, minute: 0, second: 0, of: now) }.filter { $0 > now } + [tomorrow.addingTimeInterval(1)]
        completion(Timeline(entries: times.map { Entry(date: $0, s: HQStore.read($0)) }, policy: .after(tomorrow.addingTimeInterval(60))))
    }
    static var sample: HQStore.Summary {
        var s = HQStore.Summary(); s.level = 7; s.into = 215; s.need = 340; s.streak = 4; s.name = "Infall"; s.water = .init(have: 3, need: 8)
        s.dailies = [("move", "Move", true), ("learn", "Learn", true), ("career", "Career", false), ("explore", "Explore", false), ("reflect", "Reflect", false)].map { .init(id: $0.0, label: $0.1, done: $0.2) }
        return s
    }
}

// MARK: - The look

extension Color {
    static let ground = Color(red: 0.02, green: 0.024, blue: 0.05), disc = Color(red: 0.655, green: 0.706, blue: 1), deep = Color(red: 0.294, green: 0.231, blue: 0.784)
}

/// The near side of the disc, crossing in front of the hole. Units: 1 is the radius of the hole.
struct Front: Shape {
    var a: CGFloat = 1.75
    func path(in r: CGRect) -> Path {
        let k: CGFloat = 0.5523, b: CGFloat = 0.6, i: CGFloat = 1.1, j: CGFloat = 0.44, u: CGFloat = 0.16, x: CGFloat = 1.42, s = min(r.width, r.height) / 3.6
        func p(_ px: CGFloat, _ py: CGFloat) -> CGPoint { CGPoint(x: r.midX + px * s, y: r.midY + py * s) }
        var d = Path()
        d.move(to: p(-x, -u))
        d.addCurve(to: p(-a, 0.02), control1: p(-x - (a - x) * 0.7, -u * 0.86), control2: p(-a, -u * 0.5))
        d.addCurve(to: p(0, b), control1: p(-a, b * 0.42), control2: p(-a * k, b))
        d.addCurve(to: p(a, 0.02), control1: p(a * k, b), control2: p(a, b * 0.42))
        d.addCurve(to: p(x, -u), control1: p(a, -u * 0.5), control2: p(x + (a - x) * 0.7, -u * 0.86))
        d.addCurve(to: p(i, j * 0.42), control1: p(x + 0.03, -u * 0.3), control2: p(x * 0.93, j * 0.2))
        d.addCurve(to: p(0, j), control1: p(i * 0.8, j * 0.8), control2: p(i * 0.45, j))
        d.addCurve(to: p(-i, j * 0.42), control1: p(-i * 0.45, j), control2: p(-i * 0.8, j * 0.8))
        d.addCurve(to: p(-x, -u), control1: p(-x * 0.93, j * 0.2), control2: p(-x - 0.03, -u * 0.3))
        d.closeSubpath()
        return d
    }
}

/// A black hole whose ring has one part for each habit. A part lights up when its habit is done.
struct Hole<Middle: View>: View {
    let done: [Bool]
    @ViewBuilder let middle: Middle
    var body: some View {
        GeometryReader { g in
            let s = min(g.size.width, g.size.height), n = max(1, done.count), all = !done.isEmpty && done.allSatisfy { $0 }
            ZStack {
                ForEach(0..<n, id: \.self) { i in
                    Circle().trim(from: (CGFloat(i) + 0.05) / CGFloat(n), to: (CGFloat(i) + 0.95) / CGFloat(n))
                        .stroke(i < done.count && done[i] ? (all ? Color.mint : .white) : Color.deep.opacity(0.65), style: StrokeStyle(lineWidth: s * 0.085))
                        .rotationEffect(.degrees(-90)).frame(width: s * 0.76, height: s * 0.76)
                }
                Circle().stroke(Color.disc, lineWidth: max(1, s * 0.015)).frame(width: s * 0.57, height: s * 0.57)
                Front().fill(LinearGradient(colors: [.deep, .disc, .white, .white], startPoint: .leading, endPoint: .trailing)).rotationEffect(.degrees(-11)).shadow(color: .ground, radius: 2)
                middle.offset(y: -s * 0.02)
            }.frame(width: g.size.width, height: g.size.height)
        }.accessibilityElement(children: .ignore).accessibilityLabel("\(done.filter { $0 }.count) of \(done.count) habits done")
    }
}

extension View {
    func space(_ go: String) -> some View { containerBackground(for: .widget) { Color.ground }.widgetURL(URL(string: "infall://open#\(go)")).foregroundStyle(.white) }
}

// MARK: - Right now: changes with the time of day

struct NowView: View {
    let e: Entry
    @Environment(\.widgetFamily) var family
    var next: HQStore.Habit? { e.s.dailies.first { !$0.done } }
    var line: HQStore.Line? { e.s.line.flatMap { $0.all > 0 ? $0 : nil } }          // the line-up when the app has set one out today, else the habits
    var done: Int { line?.done ?? e.s.dailies.filter(\.done).count }
    var all: Int { max(1, line?.all ?? e.s.dailies.count) }
    var step: String? { if let line { return line.done >= line.all ? nil : line.text.isEmpty ? next?.label ?? "Open for the next stop" : line.text }; return next?.label }
    var hour: Int { Calendar.current.component(.hour, from: e.date) }
    var lines: (String, String) {
        if let line { return step.map { ("\(line.done) of \(line.all) done", $0) } ?? ("All \(line.all) done", "See you tomorrow") }
        guard let next else { return e.s.dailies.isEmpty ? ("Open Infall", "Pick your habits") : ("All done", "See you tomorrow") }
        switch hour { case ..<12: return ("This morning", next.label); case ..<17: return ("\(e.s.dailies.count - done) to go", "Next: \(next.label)"); case ..<21: return ("Tonight", next.label); default: return ("Before bed", next.label) }
    }
    var body: some View {
        switch family {
        case .accessoryCircular: Gauge(value: Double(done), in: 0...Double(all)) { Text("Done") } currentValueLabel: { Text("\(done)") }.gaugeStyle(.accessoryCircularCapacity).containerBackground(.clear, for: .widget)
        case .accessoryRectangular: VStack(alignment: .leading) { Text("\(done) of \(all) done").font(.headline); Text(step.map { "Next: \($0)" } ?? "See you tomorrow"); ProgressView(value: Double(done), total: Double(all)) }.containerBackground(.clear, for: .widget)
        case .accessoryInline: Text(step.map { "\(done) of \(all). \($0)" } ?? "All done today").containerBackground(.clear, for: .widget)
        case .systemSmall: VStack(spacing: 8) { Hole(done: e.s.dailies.map(\.done)) { Text("\(done)").font(.title2.bold()) }; button }.space("now")
        default:
            HStack(spacing: 16) {
                Hole(done: e.s.dailies.map(\.done)) { Text("\(done)").font(.title.bold()) }.frame(width: 118)
                VStack(alignment: .leading, spacing: 5) { Text(lines.0).font(.subheadline).opacity(0.75); Text(lines.1).font(.headline).lineLimit(2); Spacer(minLength: 0); button }.frame(maxWidth: .infinity, alignment: .leading)
            }.space("now")
        }
    }
    @ViewBuilder var button: some View {
        if let next {
            Button(intent: TickHabit(id: next.id)) { Label(next.label, systemImage: "checkmark").font(.subheadline.weight(.semibold)).lineLimit(1).frame(maxWidth: .infinity, minHeight: 38).foregroundStyle(Color.ground).background(Color.disc, in: Capsule()) }.buttonStyle(.plain)
        } else { Text(lines.1).font(.footnote).opacity(0.75) }
    }
}

// MARK: - Water

struct WaterView: View {
    let e: Entry
    @Environment(\.widgetFamily) var family
    var body: some View {
        let w = e.s.water, f = min(1, Double(w.have) / Double(max(1, w.need)))
        switch family {
        case .accessoryCircular: Gauge(value: f) { Image(systemName: "drop.fill") } currentValueLabel: { Text("\(w.have)") }.gaugeStyle(.accessoryCircularCapacity).containerBackground(.clear, for: .widget)
        default:
            VStack(spacing: 10) {
                HStack {
                    ZStack(alignment: .bottom) { Color.blue.opacity(0.3); Color.blue.frame(height: 66 * max(0.08, f)) }.frame(width: 66, height: 66).clipShape(Circle()).accessibilityHidden(true)
                    VStack { Text("\(w.have)").font(.title.bold()).contentTransition(.numericText()); Text("of \(w.need)").font(.footnote) }.frame(maxWidth: .infinity)
                }
                Button(intent: AddWater()) { Text("Add water").font(.subheadline.weight(.semibold)).frame(maxWidth: .infinity, minHeight: 38).foregroundStyle(Color.ground).background(Color.disc, in: Capsule()) }.buttonStyle(.plain)
            }.space("now")
        }
    }
}

// MARK: - Countdown

struct CountView: View {
    let e: Entry
    @Environment(\.widgetFamily) var family
    func days(_ iso: String) -> Int? {
        let p = iso.split(separator: "-").compactMap { Int($0) }; guard p.count == 3 else { return nil }
        let cal = Calendar.current; guard let d = cal.date(from: DateComponents(year: p[0], month: p[1], day: p[2])) else { return nil }
        return cal.dateComponents([.day], from: cal.startOfDay(for: e.date), to: d).day
    }
    var list: [(String, Int)] { e.s.dates.compactMap { d in days(d.date).map { (d.t, $0) } }.filter { $0.1 >= 0 }.sorted { $0.1 < $1.1 } }
    var body: some View {
        if let first = list.first {
            switch family {
            case .accessoryInline: Text("\(first.1) days: \(first.0)").containerBackground(.clear, for: .widget)
            case .accessoryRectangular: VStack(alignment: .leading) { Text(first.1 == 0 ? "Today" : "\(first.1) days").font(.headline); Text(first.0).lineLimit(2) }.containerBackground(.clear, for: .widget)
            case .systemSmall: VStack(spacing: 4) { Hole(done: [true]) { Text("\(first.1)").font(.title2.bold()).minimumScaleFactor(0.7) }; Text(first.0).font(.footnote.weight(.semibold)).lineLimit(2).multilineTextAlignment(.center) }.space("today")
            default:
                HStack(spacing: 16) {
                    Hole(done: [true]) { Text("\(first.1)").font(.title.bold()).minimumScaleFactor(0.7) }.frame(width: 112)
                    VStack(alignment: .leading, spacing: 8) { ForEach(Array(list.prefix(3).enumerated()), id: \.offset) { _, x in HStack { Text(x.0).font(.subheadline).lineLimit(1); Spacer(minLength: 4); Text(x.1 == 0 ? "Today" : "\(x.1)d").font(.subheadline.weight(.semibold)).monospacedDigit() } } }.frame(maxWidth: .infinity)
                }.space("today")
            }
        } else { Text("Add a date in Infall").font(.footnote).multilineTextAlignment(.center).space("today") }
    }
}

// MARK: - Today: everything on one card

struct TodayView: View {
    let e: Entry
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 16) {
                Hole(done: e.s.dailies.map(\.done)) { Text("\(min(100, e.s.xp * 100 / e.s.bar))%").font(.headline) }.frame(width: 124, height: 124)
                VStack(alignment: .leading, spacing: 5) {
                    Text("Level \(e.s.level)").font(.headline); ProgressView(value: Double(min(e.s.into, e.s.need)), total: Double(e.s.need)).tint(Color.disc)
                    Text("\(e.s.streak) day streak").font(.subheadline).opacity(0.75); Text("Water \(e.s.water.have) of \(e.s.water.need)").font(.subheadline).opacity(0.75)
                }
            }
            Spacer(minLength: 0)
            ForEach(e.s.dailies.prefix(5), id: \.id) { h in
                Button(intent: TickHabit(id: h.id)) { HStack { Image(systemName: h.done ? "checkmark.circle.fill" : "circle").foregroundStyle(h.done ? Color.disc : .white.opacity(0.7)); Text(h.label).font(.subheadline.weight(.semibold)).opacity(h.done ? 0.6 : 1); Spacer() }.frame(minHeight: 32).contentShape(Rectangle()) }.buttonStyle(.plain)
            }
        }.space("now")
    }
}

// MARK: - The four widgets

struct NowWidget: Widget { var body: some WidgetConfiguration { StaticConfiguration(kind: "now", provider: Provider()) { NowView(e: $0) }.configurationDisplayName("Right now").description("Your next step, changing through the day.").supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline]) } }
struct TodayWidget: Widget { var body: some WidgetConfiguration { StaticConfiguration(kind: "today", provider: Provider()) { TodayView(e: $0) }.configurationDisplayName("Today").description("Habits, level, streak and water.").supportedFamilies([.systemLarge]) } }
struct CountWidget: Widget { var body: some WidgetConfiguration { StaticConfiguration(kind: "count", provider: Provider()) { CountView(e: $0) }.configurationDisplayName("Countdown").description("Days to what's coming.").supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline]) } }
struct WaterWidget: Widget { var body: some WidgetConfiguration { StaticConfiguration(kind: "water", provider: Provider()) { WaterView(e: $0) }.configurationDisplayName("Water").description("One tap adds a glass.").supportedFamilies([.systemSmall, .accessoryCircular]) } }

@main struct HQWidgets: WidgetBundle { var body: some Widget { NowWidget(); TodayWidget(); CountWidget(); WaterWidget() } }
