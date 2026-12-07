// Golden comparisons that allow a sliver of anti-aliased edge pixels to
// differ, so goldens made on one machine pass on CI's Linux runners.

import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';

/// Share of pixels a golden may differ in (0.5%): edge pixels only. A
/// changed shape moves far more (a single eye centre is about 1.5% of a
/// 256 px code).
const double goldenTolerance = 0.005;

class _TolerantComparator extends LocalFileComparator {
  _TolerantComparator(super.testFile);

  @override
  Future<bool> compare(Uint8List imageBytes, Uri golden) async {
    final result = await GoldenFileComparator.compareLists(
        imageBytes, await getGoldenBytes(golden));
    if (result.passed || result.diffPercent <= goldenTolerance) {
      result.dispose();
      return true;
    }
    final error = await generateFailureOutput(result, golden, basedir);
    result.dispose();
    throw FlutterError(error);
  }
}

/// Replaces the default golden comparator with the tolerant one.
void useTolerantGoldens() {
  final current = goldenFileComparator;
  if (current is LocalFileComparator) {
    goldenFileComparator =
        _TolerantComparator(current.basedir.resolve('golden_test.dart'));
  }
}
