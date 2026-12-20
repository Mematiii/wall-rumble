import UIKit
import Capacitor

/// The phone's own window. The storyboard fills it.
class PhoneSceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
}

class MainViewController: CAPBridgeViewController {
    private var playing = false
    private var projector: Any? // UISceneAccessoryRegistration, iOS 27 and later

    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(WallLinkPlugin())
    }

    override open func viewDidLoad() {
        super.viewDidLoad()
        // From iOS 27 an app must ask for the projector scene. Before that, iOS opens it from Info.plist.
        if #available(iOS 27.0, *) {
            let configuration = UISceneConfiguration()
            configuration.delegateClass = ProjectorSceneDelegate.self
            projector = registerSceneAccessory(UISceneAccessory.externalNonInteractive(sceneConfiguration: configuration))
        }
    }

    override open var supportedInterfaceOrientations: UIInterfaceOrientationMask { playing ? .landscape : .portrait }
    override open var prefersStatusBarHidden: Bool { true }
    override open var prefersHomeIndicatorAutoHidden: Bool { playing }
    /// A thumb sliding off the edge should not leave the game.
    override open var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { playing ? .all : [] }

    func setPlaying(_ on: Bool) {
        playing = on
        setNeedsUpdateOfSupportedInterfaceOrientations()
        setNeedsUpdateOfHomeIndicatorAutoHidden()
        setNeedsUpdateOfScreenEdgesDeferringSystemGestures()
        view.window?.windowScene?.requestGeometryUpdate(.iOS(interfaceOrientations: on ? .landscapeRight : .portrait)) { error in
            print("rotation refused: \(error.localizedDescription)")
        }
    }
}
