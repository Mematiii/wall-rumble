import UIKit
import WebKit

/// The one projector or TV page, shared between its screen and the phone's plugin.
final class ProjectorHub {
    static let shared = ProjectorHub()
    var onMessage: ((String) -> Void)?
    var onConnection: ((Bool) -> Void)?
    private weak var page: ProjectorViewController?

    var isConnected: Bool { page != nil }

    func attach(_ page: ProjectorViewController) {
        self.page = page
        onConnection?(true)
    }

    func detach(_ page: ProjectorViewController?) {
        guard page == nil || page === self.page else { return }
        self.page = nil
        onConnection?(false)
    }

    func send(_ text: String) { page?.receive(text) }
}

/// iOS opens this scene when an HDMI adapter or Screen Mirroring connects.
/// The projector then shows the game only, not a copy of the phone.
class ProjectorSceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }
        let page = ProjectorViewController()
        let w = UIWindow(windowScene: windowScene)
        w.backgroundColor = .black
        w.rootViewController = page
        w.isHidden = false
        window = w
        ProjectorHub.shared.attach(page)
    }

    func sceneDidDisconnect(_ scene: UIScene) {
        ProjectorHub.shared.detach(window?.rootViewController as? ProjectorViewController)
        window = nil
    }
}

final class ProjectorViewController: UIViewController {
    private var web: WKWebView?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        let config = WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.allowsInlineMediaPlayback = true
        config.userContentController.addUserScript(
            WKUserScript(source: "window.WR_ROLE='display'", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.add(MessageRelay(), name: "wr")
        let w = WKWebView(frame: view.bounds, configuration: config)
        w.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        w.isOpaque = false
        w.backgroundColor = .black
        w.scrollView.backgroundColor = .black
        w.scrollView.isScrollEnabled = false
        w.scrollView.contentInsetAdjustmentBehavior = .never
        view.addSubview(w)
        web = w
        if let folder = Bundle.main.url(forResource: "public", withExtension: nil) {
            w.loadFileURL(folder.appendingPathComponent("index.html"), allowingReadAccessTo: folder)
        }
    }

    func receive(_ text: String) {
        web?.callAsyncJavaScript("if(window.WR)window.WR.rx(d)", arguments: ["d": text], in: nil, in: .page, completionHandler: nil)
    }
}

/// Kept apart from the view controller so the web view does not hold on to it.
private final class MessageRelay: NSObject, WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if let text = message.body as? String { ProjectorHub.shared.onMessage?(text) }
    }
}
