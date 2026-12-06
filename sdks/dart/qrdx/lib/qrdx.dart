/// QR codes in QRdx's styles drawn in pure Dart (parity tier T1), a client
/// for the QRdx REST API and a webhook verifier.
library;

export 'src/code.dart' show QrdxCode;
export 'src/design.dart'
    show
        QrdxColor,
        QrdxDesign,
        QrdxEyeColor,
        QrdxEyeShape,
        QrdxGradientStop,
        QrdxLinearGradient,
        QrdxLogo,
        QrdxPaint,
        QrdxRadialGradient,
        UnsupportedLocallyException,
        bodyPatterns,
        errorLevels,
        eyeCenterPatterns,
        eyePatterns;
export 'src/node.dart' show QrdxNode;
export 'src/render.dart' show QrdxSymbol;
