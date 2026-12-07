// SVG path data read into absolute commands, so a renderer (qrdx_flutter's
// painter) draws exactly the path data the SVG has.

/// One absolute path command.
sealed class PathCommand {
  const PathCommand();
}

/// Starts a new subpath at (x, y).
class MoveTo extends PathCommand {
  /// A move.
  const MoveTo(this.x, this.y);

  /// Target x.
  final double x;

  /// Target y.
  final double y;
}

/// A straight line to (x, y).
class LineTo extends PathCommand {
  /// A line.
  const LineTo(this.x, this.y);

  /// Target x.
  final double x;

  /// Target y.
  final double y;
}

/// A cubic Bézier curve to (x, y).
class CubicTo extends PathCommand {
  /// A cubic curve.
  const CubicTo(this.x1, this.y1, this.x2, this.y2, this.x, this.y);

  /// First control point x.
  final double x1;

  /// First control point y.
  final double y1;

  /// Second control point x.
  final double x2;

  /// Second control point y.
  final double y2;

  /// Target x.
  final double x;

  /// Target y.
  final double y;
}

/// A quadratic Bézier curve to (x, y).
class QuadTo extends PathCommand {
  /// A quadratic curve.
  const QuadTo(this.x1, this.y1, this.x, this.y);

  /// Control point x.
  final double x1;

  /// Control point y.
  final double y1;

  /// Target x.
  final double x;

  /// Target y.
  final double y;
}

/// An elliptical arc to (x, y), with SVG's parameters.
class ArcTo extends PathCommand {
  /// An arc.
  const ArcTo(this.rx, this.ry, this.rotation, this.largeArc, this.sweep,
      this.x, this.y);

  /// Radius along x.
  final double rx;

  /// Radius along y.
  final double ry;

  /// Rotation of the ellipse, in degrees.
  final double rotation;

  /// Take the longer of the two arcs.
  final bool largeArc;

  /// Sweep in the positive-angle direction (clockwise on screen).
  final bool sweep;

  /// Target x.
  final double x;

  /// Target y.
  final double y;
}

/// Closes the current subpath.
class ClosePath extends PathCommand {
  /// A close.
  const ClosePath();
}

/// Reads SVG path data (every command, absolute or relative) into absolute
/// commands. H and V become lines, S and T become curves.
List<PathCommand> parsePathData(String d) {
  final out = <PathCommand>[];
  final s = _Scanner(d);
  var x = 0.0, y = 0.0, startX = 0.0, startY = 0.0;
  double? lastCx, lastCy, lastQx, lastQy;
  String? command;
  while (true) {
    s.skipSeparators();
    if (s.done) {
      break;
    }
    final c = s.peek();
    if (_isCommand(c)) {
      command = c;
      s.next();
    } else if (command == null) {
      throw FormatException('Path data must start with a command', d, s.pos);
    }
    final cmd = command;
    final relative = cmd == cmd.toLowerCase();
    switch (cmd.toUpperCase()) {
      case 'M':
        x = s.number() + (relative ? x : 0);
        y = s.number() + (relative ? y : 0);
        startX = x;
        startY = y;
        out.add(MoveTo(x, y));
        // Further pairs after a move are lines
        command = relative ? 'l' : 'L';
        lastCx = lastQx = null;
      case 'L':
        x = s.number() + (relative ? x : 0);
        y = s.number() + (relative ? y : 0);
        out.add(LineTo(x, y));
        lastCx = lastQx = null;
      case 'H':
        x = s.number() + (relative ? x : 0);
        out.add(LineTo(x, y));
        lastCx = lastQx = null;
      case 'V':
        y = s.number() + (relative ? y : 0);
        out.add(LineTo(x, y));
        lastCx = lastQx = null;
      case 'C':
        final x1 = s.number() + (relative ? x : 0);
        final y1 = s.number() + (relative ? y : 0);
        final x2 = s.number() + (relative ? x : 0);
        final y2 = s.number() + (relative ? y : 0);
        x = s.number() + (relative ? x : 0);
        y = s.number() + (relative ? y : 0);
        out.add(CubicTo(x1, y1, x2, y2, x, y));
        lastCx = x2;
        lastCy = y2;
        lastQx = null;
      case 'S':
        final x1 = lastCx == null ? x : 2 * x - lastCx;
        final y1 = lastCy == null || lastCx == null ? y : 2 * y - lastCy;
        final x2 = s.number() + (relative ? x : 0);
        final y2 = s.number() + (relative ? y : 0);
        x = s.number() + (relative ? x : 0);
        y = s.number() + (relative ? y : 0);
        out.add(CubicTo(x1, y1, x2, y2, x, y));
        lastCx = x2;
        lastCy = y2;
        lastQx = null;
      case 'Q':
        final x1 = s.number() + (relative ? x : 0);
        final y1 = s.number() + (relative ? y : 0);
        x = s.number() + (relative ? x : 0);
        y = s.number() + (relative ? y : 0);
        out.add(QuadTo(x1, y1, x, y));
        lastQx = x1;
        lastQy = y1;
        lastCx = null;
      case 'T':
        final x1 = lastQx == null ? x : 2 * x - lastQx;
        final y1 = lastQy == null || lastQx == null ? y : 2 * y - lastQy;
        x = s.number() + (relative ? x : 0);
        y = s.number() + (relative ? y : 0);
        out.add(QuadTo(x1, y1, x, y));
        lastQx = x1;
        lastQy = y1;
        lastCx = null;
      case 'A':
        final rx = s.number();
        final ry = s.number();
        final rotation = s.number();
        final largeArc = s.flag();
        final sweep = s.flag();
        x = s.number() + (relative ? x : 0);
        y = s.number() + (relative ? y : 0);
        out.add(ArcTo(rx, ry, rotation, largeArc, sweep, x, y));
        lastCx = lastQx = null;
      case 'Z':
        x = startX;
        y = startY;
        out.add(const ClosePath());
        lastCx = lastQx = null;
        command = null;
      default:
        throw FormatException('Unknown path command $cmd', d, s.pos);
    }
  }
  return out;
}

bool _isCommand(String c) => 'MmLlHhVvCcSsQqTtAaZz'.contains(c);

class _Scanner {
  _Scanner(this.text);
  final String text;
  int pos = 0;

  bool get done => pos >= text.length;
  String peek() => text[pos];
  void next() => pos++;

  void skipSeparators() {
    while (!done && ' \t\r\n,'.contains(text[pos])) {
      pos++;
    }
  }

  double number() {
    skipSeparators();
    final match = _number.matchAsPrefix(text, pos);
    if (match == null) {
      throw FormatException('Expected a number', text, pos);
    }
    pos = match.end;
    return double.parse(match[0]!);
  }

  bool flag() {
    skipSeparators();
    if (done || (text[pos] != '0' && text[pos] != '1')) {
      throw FormatException('Expected an arc flag', text, pos);
    }
    return text[pos++] == '1';
  }

  static final RegExp _number =
      RegExp(r'[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?');
}
