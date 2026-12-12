import Combine
import SafariServices
import SwiftUI

/// Whether Safari has the extension turned on, as Safari reports it.
@MainActor
final class ExtensionStatus: ObservableObject {
  enum State {
    case checking, on, off, unknown
  }

  @Published private(set) var state = State.checking
  @Published private(set) var settingsError: String?

  func refresh() async {
    do {
      let current = try await SFSafariExtensionManager.stateOfSafariExtension(
        withIdentifier: extensionBundleIdentifier)
      state = current.isEnabled ? .on : .off
    } catch {
      state = .unknown
    }
  }

  func openSafariSettings() async {
    settingsError = nil
    do {
      try await SFSafariApplication.showPreferencesForExtension(
        withIdentifier: extensionBundleIdentifier)
    } catch {
      settingsError =
        "Safari couldn't open its settings. Open Safari, choose Safari > Settings, then click Extensions."
    }
  }
}

struct ContentView: View {
  @StateObject private var status = ExtensionStatus()

  var body: some View {
    VStack(alignment: .leading, spacing: 20) {
      HStack(spacing: 14) {
        Image(nsImage: NSApplication.shared.applicationIconImage)
          .resizable()
          .frame(width: 64, height: 64)
          .accessibilityHidden(true)
        VStack(alignment: .leading, spacing: 2) {
          Text("QRdx for Safari")
            .font(.title2.weight(.semibold))
          Text("QR codes for the page you're on")
            .foregroundStyle(.secondary)
        }
      }

      Text(
        "QRdx adds a button to Safari's toolbar. Click it to see a styled QR code for the page you're on, pick one of 12 styles, then download it as PNG or SVG or copy it. Right-click a link, an image or selected text to make a code for exactly that. Codes are made on your Mac: no account, no tracking."
      )
      .fixedSize(horizontal: false, vertical: true)

      Divider()

      VStack(alignment: .leading, spacing: 10) {
        HStack(spacing: 8) {
          Circle()
            .fill(status.state == .on ? Color.accentColor : Color.secondary)
            .frame(width: 8, height: 8)
            .accessibilityHidden(true)
          Text(headline)
            .font(.headline)
        }
        if status.state == .on {
          Text("Click the QRdx button in Safari's toolbar on any page.")
            .foregroundStyle(.secondary)
        } else if status.state != .checking {
          VStack(alignment: .leading, spacing: 4) {
            Text("1. Click Open Safari Settings.")
            Text("2. In Extensions, tick QRdx.")
            Text("3. Click the QRdx button in Safari's toolbar on any page.")
          }
          .foregroundStyle(.secondary)
          Text("QRdx needs Safari 17 or later.")
            .font(.caption)
            .foregroundStyle(.secondary)
        }
        if let error = status.settingsError {
          Text(error)
            .font(.callout)
            .fixedSize(horizontal: false, vertical: true)
        }
      }

      HStack {
        Spacer()
        Button("Open Safari Settings") {
          Task { await status.openSafariSettings() }
        }
        .buttonStyle(.borderedProminent)
        .controlSize(.large)
        .keyboardShortcut(.defaultAction)
      }
    }
    .padding(28)
    .frame(width: 460)
    .task { await status.refresh() }
    // Check again when people come back from Safari's settings.
    .onReceive(
      NotificationCenter.default.publisher(for: NSApplication.didBecomeActiveNotification)
    ) { _ in
      Task { await status.refresh() }
    }
  }

  private var headline: String {
    switch status.state {
    case .checking: "Checking Safari…"
    case .on: "QRdx is on in Safari"
    case .off: "QRdx is off in Safari"
    case .unknown: "Couldn't check whether QRdx is on"
    }
  }
}
