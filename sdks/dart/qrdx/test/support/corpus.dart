// Reads the conformance corpus (sdks/conformance) and normalises SVG the way
// its README says, for the conformance tests.

import 'dart:convert';
import 'dart:io';

/// The corpus folder, from this package's folder (where `dart test` runs).
final Directory corpusDir = Directory('../../conformance');

/// manifest.json.
Map<String, Object?> readManifest() =>
    jsonDecode(File('${corpusDir.path}/manifest.json').readAsStringSync())
        as Map<String, Object?>;

/// `cases/<id>.json`.
Map<String, Object?> readCase(String id) =>
    jsonDecode(File('${corpusDir.path}/cases/$id.json').readAsStringSync())
        as Map<String, Object?>;

class _Element {
  _Element(this.name);
  final String name;
  final List<MapEntry<String, String>> attributes = [];
  final List<Object> children = [];
}

/// The SVG after the corpus's normalisation: ids renamed in document order,
/// attributes sorted, every element closed, the engine's entities.
String normalizeSvg(String svg) {
  final root = _parse(svg);
  final ids = <String, String>{};
  void collect(_Element e) {
    for (final a in e.attributes) {
      if (a.key == 'id') {
        ids[a.value] = 'id${ids.length}';
      }
    }
    for (final c in e.children) {
      if (c is _Element) {
        collect(c);
      }
    }
  }

  collect(root);
  final out = StringBuffer();
  void write(_Element e) {
    final attrs = [
      for (final a in e.attributes)
        MapEntry(a.key, _rename(a.key, a.value, ids)),
    ]..sort((a, b) => a.key.compareTo(b.key));
    out.write('<${e.name}');
    for (final a in attrs) {
      out.write(' ${a.key}="${_escape(a.value)}"');
    }
    out.write('>');
    for (final c in e.children) {
      if (c is _Element) {
        write(c);
      } else {
        out.write(_escape(c as String));
      }
    }
    out.write('</${e.name}>');
  }

  write(root);
  return out.toString();
}

String _rename(String name, String value, Map<String, String> ids) {
  if (name == 'id') {
    return ids[value] ?? value;
  }
  if ((name == 'href' || name == 'xlink:href') &&
      value.startsWith('#') &&
      ids.containsKey(value.substring(1))) {
    return '#${ids[value.substring(1)]}';
  }
  return value.replaceAllMapped(RegExp(r'url\(#([^)]+)\)'),
      (m) => ids.containsKey(m[1]) ? 'url(#${ids[m[1]]})' : m[0]!);
}

String _escape(String value) => value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#x27;');

String _unescape(String value) => value
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');

_Element _parse(String svg) {
  var i = 0;
  final stack = <_Element>[];
  _Element? root;
  final tagOpen = RegExp(r'<([A-Za-z][\w:.-]*)');
  final attr = RegExp(r'\s*([\w:.-]+)="([^"]*)"');
  while (i < svg.length) {
    if (svg.startsWith('</', i)) {
      final end = svg.indexOf('>', i);
      stack.removeLast();
      i = end + 1;
    } else if (svg[i] == '<') {
      final m = tagOpen.matchAsPrefix(svg, i)!;
      final element = _Element(m[1]!);
      i = m.end;
      while (true) {
        final a = attr.matchAsPrefix(svg, i);
        if (a == null) {
          break;
        }
        element.attributes.add(MapEntry(a[1]!, _unescape(a[2]!)));
        i = a.end;
      }
      while (svg[i] == ' ') {
        i++;
      }
      final selfClosing = svg.startsWith('/>', i);
      i += selfClosing ? 2 : 1;
      if (stack.isNotEmpty) {
        stack.last.children.add(element);
      } else {
        root = element;
      }
      if (!selfClosing) {
        stack.add(element);
      }
    } else {
      final end = svg.indexOf('<', i);
      final text = svg.substring(i, end < 0 ? svg.length : end);
      if (stack.isNotEmpty) {
        stack.last.children.add(_unescape(text));
      }
      i = end < 0 ? svg.length : end;
    }
  }
  return root!;
}
