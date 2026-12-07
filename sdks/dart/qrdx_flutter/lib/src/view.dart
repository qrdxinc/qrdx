// QrdxView: a QR code drawn natively with QrdxPainter, at parity tier T1.

import 'dart:convert';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:qrdx/qrdx.dart';

import 'logo.dart';
import 'painter.dart';

/// A QR code in QRdx's styles, drawn with a [CustomPainter].
///
/// ```dart
/// QrdxView(
///   data: 'https://qrdx.dev',
///   design: const QrdxDesign(bodyPattern: 'rounded', cornerEyePattern: 'gear'),
/// )
/// ```
///
/// The widget takes the largest square its constraints allow, or `size`
/// when given (with unbounded constraints and no `size`, the design's own
/// `size`). The logo in the design's `imageSettings` loads from its `src`
/// (a data URL or a network URL), or from `logo` when you pass one, and
/// shows as a blank space until it has loaded.
///
/// Designs that use styles above tier T1 throw
/// [UnsupportedLocallyException] when built; draw those with
/// `QrdxClient.render` from package:qrdx.
class QrdxView extends StatefulWidget {
  /// A QR code for `data`. `design` is a map of the engine's design JSON or
  /// a [QrdxDesign].
  const QrdxView({
    super.key,
    required this.data,
    this.design,
    this.size,
    this.logo,
    this.semanticLabel,
  });

  /// The text or URL to encode.
  final String data;

  /// The design: a map of design JSON, a [QrdxDesign] or null.
  final Object? design;

  /// Width and height in logical pixels; null to fill the constraints.
  final double? size;

  /// The logo image, instead of the design's `imageSettings.src`.
  final ImageProvider? logo;

  /// What screen readers say; defaults to "QR code".
  final String? semanticLabel;

  @override
  State<QrdxView> createState() => _QrdxViewState();
}

class _QrdxViewState extends State<QrdxView> {
  late QrdxCode _code;
  late String _key;
  ui.Image? _logo;
  ImageStream? _stream;
  ImageStreamListener? _listener;

  static String _keyOf(QrdxView w) =>
      '${w.data}\u0000${jsonEncode(_designMap(w.design))}';

  static Map<String, Object?> _designMap(Object? design) => design is QrdxDesign
      ? design.toJson()
      : (design as Map?)?.cast<String, Object?>() ?? const {};

  @override
  void initState() {
    super.initState();
    _build();
  }

  @override
  void didUpdateWidget(QrdxView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_keyOf(widget) != _key) {
      _build();
    } else if (oldWidget.logo != widget.logo) {
      _loadLogo();
    }
  }

  void _build() {
    _key = _keyOf(widget);
    _code = QrdxCode(widget.data, design: widget.design);
    _loadLogo();
  }

  void _loadLogo() {
    _stopListening();
    final src = logoSource(_code.drawing);
    if (src == null) {
      _logo = null;
      return;
    }
    final provider = widget.logo ?? logoProvider(src);
    final stream = provider.resolve(ImageConfiguration.empty);
    final listener = ImageStreamListener(
      (info, _) {
        if (mounted) {
          setState(() => _logo = info.image);
        }
      },
      onError: (error, stack) {
        // The code still scans without its logo; say why it's missing
        FlutterError.reportError(FlutterErrorDetails(
          exception: QrdxLogoException(src, error),
          stack: stack,
          library: 'qrdx_flutter',
          context: ErrorDescription('loading the logo of a QrdxView'),
        ));
      },
    );
    _logo = null;
    _stream = stream..addListener(listener);
    _listener = listener;
  }

  void _stopListening() {
    final listener = _listener;
    if (listener != null) {
      _stream?.removeListener(listener);
    }
    _stream = null;
    _listener = null;
  }

  @override
  void dispose() {
    _stopListening();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(builder: (context, constraints) {
      final side = widget.size ?? _fit(constraints, _code.size);
      return Semantics(
        label: widget.semanticLabel ?? 'QR code',
        image: true,
        child: CustomPaint(
          size: Size.square(side),
          painter: QrdxPainter(_code.drawing, logo: _logo),
        ),
      );
    });
  }

  static double _fit(BoxConstraints c, double fallback) {
    if (c.hasBoundedWidth && c.hasBoundedHeight) {
      return c.maxWidth < c.maxHeight ? c.maxWidth : c.maxHeight;
    }
    if (c.hasBoundedWidth) {
      return c.maxWidth;
    }
    if (c.hasBoundedHeight) {
      return c.maxHeight;
    }
    return fallback;
  }

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('data', widget.data))
      ..add(IntProperty('version', _code.symbol.version))
      ..add(StringProperty('level', _code.symbol.level));
  }
}
