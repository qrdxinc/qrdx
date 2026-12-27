# Third-party notices

Code in this package that comes from other projects, with the notices their licenses ask to travel with it.

## QR Code generator library (Python)

- Source: [Project Nayuki's QR Code generator library](https://www.nayuki.io/page/qr-code-generator-library), the `qrcodegen` 1.8.0 package on PyPI (`qrcodegen-1.8.0-py3-none-any.whl`, SHA-256 `06bf87021bc351f1c6e722ac67db8a059c4fe27bbfbca39ed7a9a2364abdd7a6`).
- What came from it: `src/qrdx/_qrcodegen.py`, the encoder, unchanged except that `make_segments` replaces half a surrogate pair with U+FFFD. The QRdx engine (`packages/qrdx/src/codegen.ts`) encodes with the TypeScript version of the same library, so both build the same symbols.

```text
QR Code generator library (Python)

Copyright (c) Project Nayuki. (MIT License)
https://www.nayuki.io/page/qr-code-generator-library

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:
- The above copyright notice and this permission notice shall be included in
  all copies or substantial portions of the Software.
- The Software is provided "as is", without warranty of any kind, express or
  implied, including but not limited to the warranties of merchantability,
  fitness for a particular purpose and noninfringement. In no event shall the
  authors or copyright holders be liable for any claim, damages or other
  liability, whether in an action of contract, tort or otherwise, arising from,
  out of or in connection with the Software or the use or other dealings in the
  Software.
```
