// A few QRdx designs drawn with QrdxView, a text field that redraws them,
// and PNG export through QrdxExport.
//
// Run with --dart-define=QRDX_SHOT=shot.png on a desktop target to save the
// window's first frame as shot.png in the app's temporary folder (the path
// is printed) and quit, for screenshots.

import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:qrdx_flutter/qrdx_flutter.dart';

const String _shotPath = String.fromEnvironment('QRDX_SHOT');

void main() => runApp(const ExampleApp());

class ExampleApp extends StatelessWidget {
  const ExampleApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'qrdx_flutter',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(colorSchemeSeed: const Color(0xFF1D4ED8)),
      home: const Gallery(),
    );
  }
}

/// The designs shown, by name.
final Map<String, Object?> designs = {
  'Defaults': null,
  'Liquid, gradient': const QrdxDesign(
    bodyPattern: 'liquid',
    cornerEyePattern: 'rounded',
    cornerEyeDotPattern: 'rounded',
    margin: 2,
    fgColor: QrdxLinearGradient([
      QrdxGradientStop('#1d4ed8', 0),
      QrdxGradientStop('#7c3aed', 100),
    ], angle: 45),
  ),
  'Dots, eye colours': {
    'bodyPattern': 'random-dots',
    'cornerEyePattern': 'squircle',
    'cornerEyeDotPattern': 'flower',
    'margin': 3,
    'bgRadius': 0.2,
    'bgColor': '#f8fafc',
    'eyeColors': {
      'topLeft': {'outer': '#dc2626'},
      'topRight': {'outer': '#059669'},
      'bottomLeft': {'outer': '#d97706'},
    },
  },
  'Classy on dark': const QrdxDesign(
    bodyPattern: 'classy-rounded',
    cornerEyePattern: 'leaf',
    cornerEyeDotPattern: 'leaf',
    fgColor: QrdxColor('#f8fafc'),
    bgColor: QrdxColor('#0f172a'),
    margin: 2,
  ),
  'Hexagons, radial': const QrdxDesign(
    bodyPattern: 'hexagon',
    cornerEyePattern: 'octagon',
    cornerEyeDotPattern: 'octagon',
    margin: 2,
    fgColor: QrdxRadialGradient([
      QrdxGradientStop('#0f766e', 0),
      QrdxGradientStop('#134e4a', 100),
    ]),
  ),
  'Gear, stitch': const QrdxDesign(
    bodyPattern: 'stitch',
    cornerEyePattern: 'gear',
    cornerEyeDotPattern: 'dots',
    margin: 2,
    fgColor: QrdxColor('#9d174d'),
  ),
};

class Gallery extends StatefulWidget {
  const Gallery({super.key});

  @override
  State<Gallery> createState() => _GalleryState();
}

class _GalleryState extends State<Gallery> {
  final _boundary = GlobalKey();
  String _data = 'https://qrdx.dev';

  @override
  void initState() {
    super.initState();
    if (_shotPath.isNotEmpty && !kIsWeb) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _saveShot());
    }
  }

  Future<void> _saveShot() async {
    final pixelRatio = View.of(context).devicePixelRatio;
    var code = 1;
    try {
      // Let the first frames settle, then capture what the window shows
      await Future<void>.delayed(const Duration(milliseconds: 800));
      final boundary = _boundary.currentContext!.findRenderObject()!
          as RenderRepaintBoundary;
      final image = await boundary.toImage(pixelRatio: pixelRatio);
      final png = await image.toByteData(format: ui.ImageByteFormat.png);
      // A sandboxed macOS app can only write inside its container, so the
      // file goes to the app's temporary folder under QRDX_SHOT's name
      final file = File('${Directory.systemTemp.path}/'
          '${_shotPath.split(Platform.pathSeparator).last}');
      file.writeAsBytesSync(png!.buffer.asUint8List());
      stdout.writeln('QRDX_SHOT ${file.path}');
      code = 0;
    } finally {
      exit(code);
    }
  }

  Future<void> _export(String name, Object? design) async {
    final png = await QrdxExport.png(_data, design: design, pixels: 1024);
    if (!mounted) {
      return;
    }
    await showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('$name: ${png.length} bytes, 1024 × 1024 px'),
        content: Image.memory(png, width: 320, height: 320),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return RepaintBoundary(
      key: _boundary,
      child: Scaffold(
        appBar: AppBar(title: const Text('qrdx_flutter')),
        body: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
              child: TextFormField(
                initialValue: _data,
                decoration: const InputDecoration(
                  labelText: 'Text or URL',
                  border: OutlineInputBorder(),
                ),
                onChanged: (value) => setState(() => _data = value),
              ),
            ),
            Expanded(
              child: GridView.extent(
                padding: const EdgeInsets.all(16),
                maxCrossAxisExtent: 240,
                mainAxisSpacing: 16,
                crossAxisSpacing: 16,
                childAspectRatio: 0.82,
                children: [
                  for (final entry in designs.entries)
                    Column(
                      children: [
                        Expanded(
                          child: QrdxView(
                            data: _data,
                            design: entry.value,
                            semanticLabel: 'QR code: ${entry.key}',
                          ),
                        ),
                        TextButton.icon(
                          onPressed: () => _export(entry.key, entry.value),
                          icon: const Icon(Icons.download),
                          label: Text(entry.key),
                        ),
                      ],
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
