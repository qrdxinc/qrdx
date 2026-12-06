# qrdx_flutter example

A few QRdx designs drawn with `QrdxView`, a text field that redraws them, and a button per design that exports a 1024 px PNG with `QrdxExport` and shows it.

The platform folders aren't kept in the repository. Make the ones you want, then run the app:

```bash
flutter create --platforms=macos,ios,android,web .
flutter run
```

On a desktop target, `--dart-define=QRDX_SHOT=shot.png` saves the window's first frame as `shot.png` in the app's temporary folder, prints its path and quits.
