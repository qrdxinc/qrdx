/// QR codes in QRdx's styles as a Flutter widget ([QrdxView]), drawn
/// natively with [QrdxPainter] at parity tier T1, and PNG export
/// ([QrdxExport]). Re-exports package:qrdx, so the design types, the API
/// client and the webhook verifier come with it.
library;

export 'package:qrdx/qrdx.dart';

export 'src/export.dart' show QrdxExport;
export 'src/logo.dart' show QrdxLogoException;
export 'src/painter.dart' show QrdxPainter, paintQrdxDrawing;
export 'src/view.dart' show QrdxView;
