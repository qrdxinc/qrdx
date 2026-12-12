import SafariServices

/// Safari needs a principal class for the extension, but QRdx has no native
/// code: everything runs in the web extension, which sends no native messages
/// (it doesn't ask for the nativeMessaging permission). Any request gets an
/// empty reply.
final class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {
  func beginRequest(with context: NSExtensionContext) {
    context.completeRequest(returningItems: [], completionHandler: nil)
  }
}
