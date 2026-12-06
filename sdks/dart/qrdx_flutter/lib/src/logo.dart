// The logo slot: which ImageProvider a drawing's logo comes from, and
// loading it to a ui.Image without a widget on screen.

import 'dart:async';
import 'dart:convert';
import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';
import 'package:qrdx/drawing.dart';

/// Thrown when a logo image can't be loaded for an export.
class QrdxLogoException implements Exception {
  /// An exception for `src`, caused by `cause`.
  QrdxLogoException(this.src, this.cause);

  /// The logo's `src` (data URLs are shortened in [toString]).
  final String src;

  /// What went wrong.
  final Object cause;

  @override
  String toString() {
    final shown = src.length > 64 ? '${src.substring(0, 64)}…' : src;
    return 'QrdxLogoException: could not load the logo $shown: $cause';
  }
}

/// The `href` of the logo in `drawing`, or null when it has none.
String? logoSource(QrdxNode drawing) {
  for (final node in drawing.descendants) {
    if (node.tag == 'image') {
      return node['href'];
    }
  }
  return null;
}

/// An ImageProvider for a logo `src`: a `data:` URL is decoded in memory,
/// anything else is fetched with [NetworkImage].
ImageProvider logoProvider(String src) {
  if (src.startsWith('data:')) {
    final comma = src.indexOf(',');
    final meta = src.substring(5, comma < 0 ? 5 : comma);
    final payload = comma < 0 ? '' : src.substring(comma + 1);
    final bytes = meta.endsWith(';base64')
        ? base64Decode(payload)
        : utf8.encode(Uri.decodeComponent(payload));
    return MemoryImage(bytes);
  }
  return NetworkImage(src);
}

/// Loads `provider` to a ui.Image. Throws [QrdxLogoException] when it fails.
Future<ui.Image> loadLogoImage(ImageProvider provider, String src) {
  final completer = Completer<ui.Image>();
  final stream = provider.resolve(ImageConfiguration.empty);
  late final ImageStreamListener listener;
  listener = ImageStreamListener(
    (info, _) {
      stream.removeListener(listener);
      if (!completer.isCompleted) {
        completer.complete(info.image);
      }
    },
    onError: (error, stack) {
      stream.removeListener(listener);
      if (!completer.isCompleted) {
        completer.completeError(QrdxLogoException(src, error), stack);
      }
    },
  );
  stream.addListener(listener);
  return completer.future;
}
