// The example app builds and shows every design.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:qrdx_flutter/qrdx_flutter.dart';
import 'package:qrdx_flutter_example/main.dart';

void main() {
  testWidgets('shows a QrdxView per design and redraws on new text',
      (tester) async {
    await tester.pumpWidget(const ExampleApp());
    expect(find.byType(QrdxView), findsNWidgets(designs.length));
    await tester.enterText(find.byType(TextFormField), 'hello');
    await tester.pump();
    final view = tester.widget<QrdxView>(find.byType(QrdxView).first);
    expect(view.data, 'hello');
  });
}
