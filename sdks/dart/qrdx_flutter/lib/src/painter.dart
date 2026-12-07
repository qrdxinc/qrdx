// Draws a QrdxCode's tree (package:qrdx's geometry layer) on a Flutter
// canvas: the same elements, attributes and path data its SVG has, so the
// widget and the SVG can't drift apart.

import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:qrdx/drawing.dart';

import 'css_color.dart';

/// Paints a drawing's `<svg>` tree, scaled to fit `size`, with the logo
/// image when it has loaded (a blank space until then).
class QrdxPainter extends CustomPainter {
  /// A painter for `drawing` (a `QrdxCode`'s [QrdxCode.drawing]).
  QrdxPainter(this.drawing, {this.logo});

  /// The `<svg>` element.
  final QrdxNode drawing;

  /// The logo's image, or null to leave its space blank.
  final ui.Image? logo;

  @override
  void paint(Canvas canvas, Size size) =>
      paintQrdxDrawing(canvas, drawing, size, logo: logo);

  @override
  bool shouldRepaint(QrdxPainter oldDelegate) =>
      !identical(oldDelegate.drawing, drawing) || oldDelegate.logo != logo;
}

/// Paints `drawing` (an `<svg>` element) into a `size` box on `canvas`.
void paintQrdxDrawing(Canvas canvas, QrdxNode drawing, Size size,
    {ui.Image? logo}) {
  final viewBox = (drawing['viewBox'] ??
          '0 0 ${drawing['width']} '
              '${drawing['height']}')
      .trim()
      .split(RegExp(r'[\s,]+'))
      .map(double.parse)
      .toList();
  final scale = math.min(size.width / viewBox[2], size.height / viewBox[3]);
  final defs = <String, QrdxNode>{
    for (final node in drawing.descendants)
      if (node['id'] != null) node['id']!: node,
  };
  canvas
    ..save()
    // Centred, as SVG's default xMidYMid meet
    ..translate((size.width - viewBox[2] * scale) / 2,
        (size.height - viewBox[3] * scale) / 2)
    ..scale(scale)
    ..translate(-viewBox[0], -viewBox[1]);
  _Painter(canvas, defs, logo).children(drawing, const _Style());
  canvas.restore();
}

class _Style {
  const _Style({this.fill = '#000000', this.fillOpacity = 1});
  final String fill;
  final double fillOpacity;

  _Style apply(QrdxNode node) {
    final fill = node['fill'];
    final opacity = node['fill-opacity'];
    if (fill == null && opacity == null) {
      return this;
    }
    return _Style(
      fill: fill ?? this.fill,
      fillOpacity: opacity == null ? fillOpacity : double.parse(opacity),
    );
  }
}

class _Painter {
  _Painter(this.canvas, this.defs, this.logo);
  final Canvas canvas;
  final Map<String, QrdxNode> defs;
  final ui.Image? logo;

  void children(QrdxNode parent, _Style style) {
    for (final child in parent.children) {
      node(child, style);
    }
  }

  void node(QrdxNode node, _Style inherited) {
    switch (node.tag) {
      case 'g':
        final style = inherited.apply(node);
        canvas.save();
        _transform(node['transform']);
        children(node, style);
        canvas.restore();
      case 'rect':
      case 'circle':
      case 'path':
        final style = inherited.apply(node);
        canvas.save();
        _transform(node['transform']);
        final paint = _paint(style);
        if (paint != null) {
          canvas.drawPath(shapePath(node), paint);
        }
        canvas.restore();
      case 'image':
        _image(node);
      default:
        // defs, gradients, stops and clip paths are drawn where used
        break;
    }
  }

  void _image(QrdxNode node) {
    final image = logo;
    if (image == null) {
      return;
    }
    canvas.save();
    _transform(node['transform']);
    final clip = _url(node['clip-path']);
    if (clip != null && defs[clip] != null) {
      final clipPath = Path();
      for (final shape in defs[clip]!.children) {
        clipPath.addPath(shapePath(shape), Offset.zero);
      }
      canvas.clipPath(clipPath);
    }
    final dst = Rect.fromLTWH(node.number('x'), node.number('y'),
        node.number('width'), node.number('height'));
    canvas.drawImageRect(
      image,
      Rect.fromLTWH(0, 0, image.width.toDouble(), image.height.toDouble()),
      dst,
      Paint()
        ..filterQuality = FilterQuality.medium
        ..isAntiAlias = true,
    );
    canvas.restore();
  }

  Paint? _paint(_Style style) {
    if (style.fill == 'none') {
      return null;
    }
    final paint = Paint()
      ..style = PaintingStyle.fill
      ..isAntiAlias = true;
    final id = _url(style.fill);
    if (id != null) {
      final gradient = defs[id];
      if (gradient == null) {
        return null;
      }
      paint
        ..shader = _shader(gradient)
        ..color = Color.fromRGBO(0, 0, 0, style.fillOpacity.clamp(0, 1));
      return paint;
    }
    // A colour no renderer reads draws black, as SVG renderers fall back
    final color = parseCssColor(style.fill) ?? const RgbaColor(0, 0, 0, 1);
    paint.color = _color(color, style.fillOpacity);
    return paint;
  }

  ui.Shader _shader(QrdxNode gradient) {
    final colors = <Color>[];
    final stops = <double>[];
    var last = 0.0;
    for (final stop in gradient.children.where((n) => n.tag == 'stop')) {
      final raw = stop['offset'] ?? '0';
      var offset = raw.endsWith('%')
          ? double.parse(raw.substring(0, raw.length - 1)) / 100
          : double.parse(raw);
      offset = offset.clamp(last, 1.0);
      last = offset;
      final color = parseCssColor(stop['stop-color'] ?? '#000000') ??
          const RgbaColor(0, 0, 0, 1);
      final opacity = double.parse(stop['stop-opacity'] ?? '1');
      colors.add(_color(color, opacity));
      stops.add(offset);
    }
    if (colors.length == 1) {
      colors.add(colors.first);
      stops.add(1);
    }
    if (gradient.tag == 'radialGradient') {
      final center = Offset(gradient.number('cx'), gradient.number('cy'));
      final focal = Offset(
          gradient.number('fx', center.dx), gradient.number('fy', center.dy));
      return ui.Gradient.radial(center, gradient.number('r'), colors, stops,
          TileMode.clamp, null, focal == center ? null : focal);
    }
    return ui.Gradient.linear(
      Offset(gradient.number('x1'), gradient.number('y1')),
      Offset(gradient.number('x2'), gradient.number('y2')),
      colors,
      stops,
    );
  }

  void _transform(String? transform) {
    if (transform == null) {
      return;
    }
    for (final m in _transformOp.allMatches(transform)) {
      final args = m[2]!
          .trim()
          .split(RegExp(r'[\s,]+'))
          .where((a) => a.isNotEmpty)
          .map(double.parse)
          .toList();
      switch (m[1]) {
        case 'translate':
          canvas.translate(args[0], args.length > 1 ? args[1] : 0);
        case 'scale':
          canvas.scale(args[0], args.length > 1 ? args[1] : args[0]);
        case 'rotate':
          if (args[0] == 0) {
            break;
          }
          final cx = args.length > 2 ? args[1] : 0.0;
          final cy = args.length > 2 ? args[2] : 0.0;
          canvas
            ..translate(cx, cy)
            ..rotate(args[0] * math.pi / 180)
            ..translate(-cx, -cy);
        case 'matrix':
          canvas.transform(Float64List.fromList([
            args[0], args[1], 0, 0, //
            args[2], args[3], 0, 0,
            0, 0, 1, 0,
            args[4], args[5], 0, 1,
          ]));
      }
    }
  }

  static final RegExp _transformOp =
      RegExp(r'(translate|scale|rotate|matrix)\(([^)]*)\)');

  static String? _url(String? value) {
    if (value == null) {
      return null;
    }
    final m = RegExp(r'^url\(#([^)]+)\)$').firstMatch(value.trim());
    return m?[1];
  }
}

Color _color(RgbaColor c, double opacity) => Color.fromRGBO(
    c.r.round(), c.g.round(), c.b.round(), (c.a * opacity).clamp(0.0, 1.0));

/// The outline of a `rect`, `circle` or `path` element as a Flutter path.
Path shapePath(QrdxNode node) {
  switch (node.tag) {
    case 'rect':
      final rect = Rect.fromLTWH(node.number('x'), node.number('y'),
          node.number('width'), node.number('height'));
      final rx = node['rx'] != null ? node.number('rx') : null;
      final ry = node['ry'] != null ? node.number('ry') : null;
      if (rx == null && ry == null) {
        return Path()..addRect(rect);
      }
      final radiusX = math.min(rx ?? ry!, rect.width / 2);
      final radiusY = math.min(ry ?? rx!, rect.height / 2);
      return Path()..addRRect(RRect.fromRectXY(rect, radiusX, radiusY));
    case 'circle':
      return Path()
        ..addOval(Rect.fromCircle(
            center: Offset(node.number('cx'), node.number('cy')),
            radius: node.number('r')));
    case 'path':
      final path = Path();
      if (node['fill-rule'] == 'evenodd') {
        path.fillType = PathFillType.evenOdd;
      }
      for (final command in parsePathData(node['d'] ?? '')) {
        switch (command) {
          case MoveTo(:final x, :final y):
            path.moveTo(x, y);
          case LineTo(:final x, :final y):
            path.lineTo(x, y);
          case CubicTo(
              :final x1,
              :final y1,
              :final x2,
              :final y2,
              :final x,
              :final y
            ):
            path.cubicTo(x1, y1, x2, y2, x, y);
          case QuadTo(:final x1, :final y1, :final x, :final y):
            path.quadraticBezierTo(x1, y1, x, y);
          case ArcTo():
            path.arcToPoint(
              Offset(command.x, command.y),
              radius: Radius.elliptical(command.rx, command.ry),
              rotation: command.rotation,
              largeArc: command.largeArc,
              clockwise: command.sweep,
            );
          case ClosePath():
            path.close();
        }
      }
      return path;
    default:
      return Path();
  }
}
