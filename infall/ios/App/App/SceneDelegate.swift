import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = ViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
        go(connectionOptions.urlContexts.first?.url, after: 3)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
        go(URLContexts.first?.url)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }

    /// A tap on a widget opens infall://open#water and so on. Only plain words and digits are passed on to the page.
    private func go(_ url: URL?, after: Double = 0.3) {
        guard let url, url.scheme == "infall", let to = url.fragment, to.range(of: "^[a-z0-9-]{1,40}$", options: .regularExpression) != nil else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + after) { [weak self] in
            (self?.window?.rootViewController as? ViewController)?.webView?.evaluateJavaScript("location.hash = '#\(to)'")
        }
    }
}
