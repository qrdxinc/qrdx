## 0.0.1

First release.

- `QrdxView` draws a QR code in QRdx's styles with a `CustomPainter`, at parity tier T1 (what `qrdx` 0.0.1 draws, from the conformance corpus of engine 0.0.69). The logo loads from the design's `imageSettings.src` or an `ImageProvider` and leaves a blank space until it has loaded.
- `QrdxExport.png` and `QrdxExport.image` draw a code to a PNG or a `ui.Image` of any size without a widget on screen.
- `QrdxPainter` and `paintQrdxDrawing` paint a `QrdxCode`'s drawing on any canvas.
