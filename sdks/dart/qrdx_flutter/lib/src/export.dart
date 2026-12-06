// PNG export without a widget on screen: the same painter, recorded into a
// picture and rasterised with toImage.

import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';
import 'package:qrdx/qrdx.dart';

import 'logo.dart';
import 'painter.dart';

/// Draws QR codes to images and PNG files, off screen.
///
/// ```dart
/// final png = await QrdxExport.png('https://qrdx.dev', pixels: 1024);
/// File('qr.png').writeAsBytesSync(png);
/// ```
abstract final class QrdxExport {
  /// The code as PNG bytes, `pixels` wide and tall. The logo loads from the
  /// design's `imageSettings.src`, or from `logo` when given; a logo that
  /// can't load throws [QrdxLogoException] rather than exporting without
  /// it.
  static Future<Uint8List> png(
    String data, {
    Object? design,
    int pixels = 1024,
    ImageProvider? logo,
  }) async {
    final image = await QrdxExport.image(QrdxCode(data, design: design),
        pixels: pixels, logo: logo);
    try {
      final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
      return bytes!.buffer.asUint8List();
    } finally {
      image.dispose();
    }
  }

  /// `code` drawn to a `pixels` × `pixels` image. Dispose of it when done.
  static Future<ui.Image> image(
    QrdxCode code, {
    required int pixels,
    ImageProvider? logo,
    ui.Image? logoImage,
  }) async {
    if (pixels <= 0) {
      throw ArgumentError.value(pixels, 'pixels', 'must be positive');
    }
    var logoPixels = logoImage;
    final src = logoSource(code.drawing);
    if (logoPixels == null && src != null) {
      logoPixels = await loadLogoImage(logo ?? logoProvider(src), src);
    }
    final recorder = ui.PictureRecorder();
    final size = Size.square(pixels.toDouble());
    paintQrdxDrawing(Canvas(recorder, Offset.zero & size), code.drawing, size,
        logo: logoPixels);
    final picture = recorder.endRecording();
    try {
      return await picture.toImage(pixels, pixels);
    } finally {
      picture.dispose();
    }
  }
}
