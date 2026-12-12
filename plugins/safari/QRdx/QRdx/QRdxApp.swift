import SwiftUI

/// The Safari web extension inside this app: the app's bundle id plus ".Extension".
let extensionBundleIdentifier = "dev.qrdx.QRdx.Extension"

/// The containing app: one window that says what the extension does and how to
/// turn it on. The extension itself is the web extension in plugins/chrome.
@main
struct QRdxApp: App {
  @NSApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate

  var body: some Scene {
    Window("QRdx", id: "main") {
      ContentView()
    }
    .windowResizability(.contentSize)
  }
}

final class AppDelegate: NSObject, NSApplicationDelegate {
  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
    true
  }
}
