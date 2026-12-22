import Capacitor
import UIKit

class ViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(HQWidgetPlugin())
        webView?.allowsBackForwardNavigationGestures = false
    }
}
