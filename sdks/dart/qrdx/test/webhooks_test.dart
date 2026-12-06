// verifyWebhook against vectors made with Node's crypto, the way the server
// signs (apps/app/lib/events/signature.ts), and against payloads this test
// signs itself.

import 'dart:convert';

import 'package:qrdx/qrdx.dart';
import 'package:test/test.dart';

const secret = 'whsec_test_dGVzdC1zZWNyZXQtZm9yLXFyZHg';

// HMAC-SHA256(secret, "<t>.<body>") computed with node:crypto
const vectors = [
  (
    1796083200,
    '{"id":"evt_1","type":"ping","created_at":"2026-12-01T00:00:00.000Z","data":{}}',
    '072ce793f096a1ef375b6497befe5605b33abae0027c22e17660f3e62bb8ede4',
  ),
  (
    1796083260,
    '{"id":"evt_2","type":"code.created","data":{"code":{"title":"Café menu ☕"}}}',
    '023eafddc687aa7e48b5e6790ec893e2b9b83bb96cc38aacb744d7c191b8df2a',
  ),
];

DateTime at(int seconds) =>
    DateTime.fromMillisecondsSinceEpoch(seconds * 1000, isUtc: true);

void main() {
  test('signatures match the server-side vectors', () {
    for (final (t, body, hex) in vectors) {
      expect(webhookSignature(secret, t, utf8.encode(body)), hex);
      expect(
        verifyWebhook(
          rawBody: body,
          signatureHeader: 't=$t,v1=$hex',
          secret: secret,
          now: at(t + 10),
        ),
        isTrue,
      );
    }
  });

  test('accepts bytes, spaces after commas and several v1 values', () {
    final (t, body, hex) = vectors[1];
    expect(
      verifyWebhookBytes(
        rawBody: utf8.encode(body),
        signatureHeader: 't=$t, v1=${'0' * 64}, v1=$hex',
        secret: secret,
        now: at(t),
      ),
      isTrue,
    );
  });

  test('rejects a changed body, a wrong secret and a bad header', () {
    final (t, body, hex) = vectors[0];
    final header = 't=$t,v1=$hex';
    expect(
        verifyWebhook(
            rawBody: '$body ',
            signatureHeader: header,
            secret: secret,
            now: at(t)),
        isFalse);
    expect(
        verifyWebhook(
            rawBody: body,
            signatureHeader: header,
            secret: '${secret}x',
            now: at(t)),
        isFalse);
    for (final bad in [
      '',
      'v1=$hex',
      't=$t',
      't=abc,v1=$hex',
      't=$t,v1=${hex.substring(1)}',
      't=$t,v0=$hex',
      't=+$t,v1=$hex',
      't=${'9' * 30},v1=$hex',
      't=$t,v1=${'é' * hex.length}',
    ]) {
      expect(
          verifyWebhook(
              rawBody: body, signatureHeader: bad, secret: secret, now: at(t)),
          isFalse,
          reason: bad);
    }
  });

  test('rejects timestamps more than five minutes away', () {
    final (t, body, hex) = vectors[0];
    final header = 't=$t,v1=$hex';
    bool check(int now) => verifyWebhook(
        rawBody: body, signatureHeader: header, secret: secret, now: at(now));
    expect(check(t + 300), isTrue);
    expect(check(t - 300), isTrue);
    expect(check(t + 301), isFalse);
    expect(check(t - 301), isFalse);
    expect(
      verifyWebhook(
        rawBody: body,
        signatureHeader: header,
        secret: secret,
        now: at(t + 3600),
        tolerance: const Duration(hours: 2),
      ),
      isTrue,
    );
  });

  test('a payload signed here verifies now', () {
    final body = jsonEncode({
      'id': 'evt_local',
      'type': 'scan.created',
      'created_at': DateTime.now().toUtc().toIso8601String(),
      'data': {'count': 1, 'scans': <Object?>[]},
    });
    final t = DateTime.now().millisecondsSinceEpoch ~/ 1000;
    final header = 't=$t,v1=${webhookSignature(secret, t, utf8.encode(body))}';
    expect(
        verifyWebhook(rawBody: body, signatureHeader: header, secret: secret),
        isTrue);
  });
}
