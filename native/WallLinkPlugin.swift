import Foundation
import UIKit
import Capacitor
import MultipeerConnectivity

/// Connects two phones to each other (Wi-Fi or Bluetooth, no internet or account needed),
/// and passes messages between the phone page and the projector page.
@objc(WallLinkPlugin)
public class WallLinkPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WallLinkPlugin"
    public let jsName = "WallLink"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "host", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "browse", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "invite", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "send", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "display", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "orient", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "haptic", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "info", returnType: CAPPluginReturnPromise)
    ]

    private static let service = "wallrumble" // also listed in Info.plist under NSBonjourServices
    private let myPeer = MCPeerID(displayName: "Player-" + UUID().uuidString.prefix(6))
    private var session: MCSession?
    private var advertiser: MCNearbyServiceAdvertiser?
    private var browser: MCNearbyServiceBrowser?
    private var rooms: [String: (peer: MCPeerID, code: String)] = [:]
    private let light = UIImpactFeedbackGenerator(style: .medium)
    private let heavy = UIImpactFeedbackGenerator(style: .heavy)

    override public func load() {
        ProjectorHub.shared.onMessage = { [weak self] text in
            self?.notifyListeners("fromDisplay", data: ["data": text])
        }
        ProjectorHub.shared.onConnection = { [weak self] connected in
            self?.notifyListeners("display", data: ["connected": connected])
        }
        // iOS stops nearby discovery while the app is in the background
        NotificationCenter.default.addObserver(self, selector: #selector(resumeDiscovery),
                                               name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    @objc private func resumeDiscovery() {
        if let a = advertiser { a.stopAdvertisingPeer(); a.startAdvertisingPeer() }
        if let b = browser { b.stopBrowsingForPeers(); b.startBrowsingForPeers() }
    }

    // MARK: Two phones

    private func newSession() {
        session?.delegate = nil
        session?.disconnect()
        let s = MCSession(peer: myPeer, securityIdentity: nil, encryptionPreference: .required)
        s.delegate = self
        session = s
    }

    private func stopAll() {
        advertiser?.stopAdvertisingPeer()
        advertiser = nil
        browser?.stopBrowsingForPeers()
        browser = nil
        rooms.removeAll()
        session?.delegate = nil
        session?.disconnect()
        session = nil
    }

    @objc func host(_ call: CAPPluginCall) {
        let code = call.getString("code") ?? "0000"
        DispatchQueue.main.async {
            self.stopAll()
            self.newSession()
            let a = MCNearbyServiceAdvertiser(peer: self.myPeer, discoveryInfo: ["code": code], serviceType: Self.service)
            a.delegate = self
            a.startAdvertisingPeer()
            self.advertiser = a
            call.resolve()
        }
    }

    @objc func browse(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.stopAll()
            self.newSession()
            let b = MCNearbyServiceBrowser(peer: self.myPeer, serviceType: Self.service)
            b.delegate = self
            b.startBrowsingForPeers()
            self.browser = b
            call.resolve()
        }
    }

    @objc func invite(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        DispatchQueue.main.async {
            guard let room = self.rooms[id], let browser = self.browser, let session = self.session else {
                call.reject("room not found")
                return
            }
            browser.invitePeer(room.peer, to: session, withContext: nil, timeout: 15)
            call.resolve()
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.stopAll()
            call.resolve()
        }
    }

    @objc func send(_ call: CAPPluginCall) {
        let text = call.getString("data") ?? ""
        let mode: MCSessionSendDataMode = (call.getBool("reliable") ?? true) ? .reliable : .unreliable
        DispatchQueue.main.async {
            if let s = self.session, !s.connectedPeers.isEmpty {
                try? s.send(Data(text.utf8), toPeers: s.connectedPeers, with: mode)
            }
            call.resolve()
        }
    }

    private func tellRooms() {
        let list: [[String: Any]] = rooms.map { ["id": $0.key, "code": $0.value.code] }
        notifyListeners("rooms", data: ["rooms": list])
    }

    // MARK: Projector, rotation, vibration

    @objc func display(_ call: CAPPluginCall) {
        let text = call.getString("data") ?? ""
        DispatchQueue.main.async {
            ProjectorHub.shared.send(text)
            call.resolve()
        }
    }

    @objc func info(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(["display": ProjectorHub.shared.isConnected])
        }
    }

    /// Sideways while playing, upright in the menus. The screen also stays awake while playing.
    @objc func orient(_ call: CAPPluginCall) {
        let landscape = call.getBool("landscape") ?? false
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = landscape
            (self.bridge?.viewController as? MainViewController)?.setPlaying(landscape)
            call.resolve()
        }
    }

    @objc func haptic(_ call: CAPPluginCall) {
        let strong = call.getBool("strong") ?? false
        DispatchQueue.main.async {
            (strong ? self.heavy : self.light).impactOccurred()
            call.resolve()
        }
    }
}

// These callbacks arrive on background threads, so everything hops to the main thread first.
extension WallLinkPlugin: MCSessionDelegate {
    public func session(_ session: MCSession, peer peerID: MCPeerID, didChange state: MCSessionState) {
        DispatchQueue.main.async {
            guard session === self.session else { return }
            switch state {
            case .connected: self.notifyListeners("peer", data: ["connected": true])
            case .notConnected: self.notifyListeners("peer", data: ["connected": false])
            default: break
            }
        }
    }

    public func session(_ session: MCSession, didReceive data: Data, fromPeer peerID: MCPeerID) {
        guard data.count < 20_000, let text = String(data: data, encoding: .utf8) else { return }
        DispatchQueue.main.async {
            guard session === self.session else { return }
            self.notifyListeners("message", data: ["data": text])
        }
    }

    public func session(_ session: MCSession, didReceive stream: InputStream, withName streamName: String, fromPeer peerID: MCPeerID) {}
    public func session(_ session: MCSession, didStartReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, with progress: Progress) {}
    public func session(_ session: MCSession, didFinishReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, at localURL: URL?, withError error: Error?) {}
}

extension WallLinkPlugin: MCNearbyServiceAdvertiserDelegate {
    public func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didReceiveInvitationFromPeer peerID: MCPeerID,
                           withContext context: Data?, invitationHandler: @escaping (Bool, MCSession?) -> Void) {
        DispatchQueue.main.async {
            let free = self.session?.connectedPeers.isEmpty ?? false // one friend at a time
            invitationHandler(free, free ? self.session : nil)
        }
    }
}

extension WallLinkPlugin: MCNearbyServiceBrowserDelegate {
    public func browser(_ browser: MCNearbyServiceBrowser, foundPeer peerID: MCPeerID, withDiscoveryInfo info: [String: String]?) {
        DispatchQueue.main.async {
            self.rooms[peerID.displayName] = (peer: peerID, code: info?["code"] ?? "?")
            self.tellRooms()
        }
    }

    public func browser(_ browser: MCNearbyServiceBrowser, lostPeer peerID: MCPeerID) {
        DispatchQueue.main.async {
            self.rooms[peerID.displayName] = nil
            self.tellRooms()
        }
    }
}
