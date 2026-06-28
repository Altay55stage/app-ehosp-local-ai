import WidgetKit
import SwiftUI

struct EHospWidgetPayload: Decodable {
    let readiness: Int
    let healthScore: Int
    let aiScore: Int
    let activeProfile: String
    let nextAction: String
    let lastSignal: String
    let connectedProvider: String
    let emergencyNumber: String
    let plusActive: Bool?
    let languageBridge: String?
    let hospitalPhrase: String?
    let updatedAt: Double
}

struct EHospWidgetEntry: TimelineEntry {
    let date: Date
    let payload: EHospWidgetPayload
}

enum EHospWidgetStore {
    static let appGroup = "group.fr.ehosp.app"
    static let key = "ehosp.widget.payload"

    static func read() -> EHospWidgetPayload {
        let fallback = EHospWidgetPayload(
            readiness: 0,
            healthScore: 0,
            aiScore: 0,
            activeProfile: "Patient",
            nextAction: "Compléter le dossier",
            lastSignal: "Aucun signal récent",
            connectedProvider: "eHosp",
            emergencyNumber: "15 / 112",
            plusActive: false,
            languageBridge: "Français",
            hospitalPhrase: "Bonjour, voici mon résumé eHosp.",
            updatedAt: Date().timeIntervalSince1970 * 1000
        )

        guard
            let defaults = UserDefaults(suiteName: appGroup),
            let raw = defaults.string(forKey: key),
            let data = raw.data(using: .utf8),
            let payload = try? JSONDecoder().decode(EHospWidgetPayload.self, from: data)
        else {
            return fallback
        }

        return payload
    }
}

struct EHospProvider: TimelineProvider {
    func placeholder(in context: Context) -> EHospWidgetEntry {
        EHospWidgetEntry(date: Date(), payload: EHospWidgetStore.read())
    }

    func getSnapshot(in context: Context, completion: @escaping (EHospWidgetEntry) -> Void) {
        completion(EHospWidgetEntry(date: Date(), payload: EHospWidgetStore.read()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<EHospWidgetEntry>) -> Void) {
        let entry = EHospWidgetEntry(date: Date(), payload: EHospWidgetStore.read())
        completion(Timeline(entries: [entry], policy: .after(Date().addingTimeInterval(900))))
    }
}

struct EHospProgressRing: View {
    let value: Int
    let label: String

    var body: some View {
        ZStack {
            Circle().stroke(Color.white.opacity(0.16), lineWidth: 8)
            Circle()
                .trim(from: 0, to: CGFloat(max(0, min(value, 100))) / 100)
                .stroke(Color.white, style: StrokeStyle(lineWidth: 8, lineCap: .round))
                .rotationEffect(.degrees(-90))
            VStack(spacing: 0) {
                Text("\(value)%").font(.system(size: 18, weight: .black)).foregroundStyle(.white)
                Text(label).font(.system(size: 8, weight: .bold)).foregroundStyle(.gray)
            }
        }
    }
}

struct EHospHealthWidgetView: View {
    @Environment(\.widgetFamily) var family
    var entry: EHospProvider.Entry

    var body: some View {
        switch family {
        case .systemSmall:
            small
                .widgetURL(URL(string: "ehosp-app://actions"))
        case .systemMedium:
            medium
                .widgetURL(URL(string: "ehosp-app://actions"))
        case .accessoryCircular:
            EHospProgressRing(value: entry.payload.readiness, label: "eHosp")
                .widgetURL(URL(string: "ehosp-app://sos"))
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 2) {
                Text("eHosp \(entry.payload.readiness)%").font(.headline)
                Text(entry.payload.nextAction).font(.caption2)
            }
            .widgetURL(URL(string: "ehosp-app://actions"))
        default:
            small
        }
    }

    var small: some View {
        ZStack {
            Color.black
            VStack(alignment: .leading, spacing: 8) {
                Text("eHosp").font(.headline).foregroundStyle(.white)
                Text(entry.payload.plusActive == true ? "\(entry.payload.activeProfile) +" : entry.payload.activeProfile)
                    .font(.caption)
                    .fontWeight(entry.payload.plusActive == true ? .black : .regular)
                    .foregroundStyle(entry.payload.plusActive == true ? Color(red: 0.84, green: 0.70, blue: 0.35) : .gray)
                EHospProgressRing(value: entry.payload.readiness, label: "Dossier")
                    .frame(width: 82, height: 82)
                Text(entry.payload.nextAction).font(.caption2).foregroundStyle(.white)
            }
            .padding()
        }
    }

    var medium: some View {
        ZStack {
            Color.black
            HStack(spacing: 14) {
                EHospProgressRing(value: entry.payload.readiness, label: "Dossier")
                    .frame(width: 92, height: 92)
                VStack(alignment: .leading, spacing: 6) {
                    Text(entry.payload.plusActive == true ? "\(entry.payload.activeProfile) +" : entry.payload.activeProfile)
                        .font(.headline)
                        .foregroundStyle(entry.payload.plusActive == true ? Color(red: 0.84, green: 0.70, blue: 0.35) : .white)
                    Text("Santé \(entry.payload.healthScore)% · IA \(entry.payload.aiScore)%")
                        .font(.caption)
                        .foregroundStyle(.gray)
                    if let bridge = entry.payload.languageBridge {
                        Text(bridge)
                            .font(.caption2)
                            .fontWeight(.bold)
                            .foregroundStyle(Color(red: 0.84, green: 0.70, blue: 0.35))
                    }
                    Text(entry.payload.lastSignal)
                        .font(.caption2)
                        .foregroundStyle(.white)
                    if let phrase = entry.payload.hospitalPhrase {
                        Text(phrase)
                            .font(.caption2)
                            .lineLimit(2)
                            .foregroundStyle(.gray)
                    }
                    Text("Source: \(entry.payload.connectedProvider)")
                        .font(.caption2)
                        .foregroundStyle(.gray)
                    Text("SOS \(entry.payload.emergencyNumber)")
                        .font(.caption)
                        .fontWeight(.black)
                        .foregroundStyle(.red)
                }
                Spacer()
            }
            .padding()
        }
    }
}

@main
struct EHospHealthWidget: Widget {
    let kind = "EHospHealthWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: EHospProvider()) { entry in
            EHospHealthWidgetView(entry: entry)
        }
        .configurationDisplayName("eHosp Santé")
        .description("Score dossier, IA, signal récent et accès SOS.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular])
    }
}
