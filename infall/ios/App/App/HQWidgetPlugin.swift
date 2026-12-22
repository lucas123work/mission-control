import Capacitor
import WidgetKit

/// The bridge to the widgets. The web app writes its summary here, and takes back what was ticked on a widget.
@objc(HQWidgetPlugin)
public class HQWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HQWidgetPlugin"
    public let jsName = "HQWidget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "take", returnType: CAPPluginReturnPromise)
    ]
    @objc func write(_ call: CAPPluginCall) {
        guard let json = call.getString("json") else { call.reject("No summary"); return }
        HQStore.write(json: json)
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
    @objc func take(_ call: CAPPluginCall) {
        let t = HQStore.take()
        call.resolve(["day": t.day.replacingOccurrences(of: "-", with: ""), "done": t.done, "water": t.water])
    }
}
