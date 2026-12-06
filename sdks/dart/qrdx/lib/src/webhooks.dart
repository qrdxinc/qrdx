// Verifying QRdx webhook requests (https://qrdx.dev/docs/webhooks): the
// `X-QRdx-Signature` header is `t=<unix seconds>,v1=<hex HMAC-SHA256>`, the
// HMAC of `<t>.<raw body>` with the endpoint's signing secret.

import 'dart:convert';

import 'package:crypto/crypto.dart';

/// How old a signature may be before it's refused (five minutes).
const Duration webhookTolerance = Duration(minutes: 5);

/// True when `signatureHeader` (the `X-QRdx-Signature` header) signs
/// `rawBody` with `secret` and its timestamp is within `tolerance` of
/// `now`. Pass the raw request body, before any JSON parsing: a body that
/// was parsed and encoded again no longer matches.
bool verifyWebhook({
  required String rawBody,
  required String signatureHeader,
  required String secret,
  DateTime? now,
  Duration tolerance = webhookTolerance,
}) =>
    verifyWebhookBytes(
      rawBody: utf8.encode(rawBody),
      signatureHeader: signatureHeader,
      secret: secret,
      now: now,
      tolerance: tolerance,
    );

/// [verifyWebhook] for a body you have as bytes.
bool verifyWebhookBytes({
  required List<int> rawBody,
  required String signatureHeader,
  required String secret,
  DateTime? now,
  Duration tolerance = webhookTolerance,
}) {
  int? timestamp;
  final signatures = <String>[];
  for (final part in signatureHeader.split(',')) {
    final trimmed = part.trim();
    final eq = trimmed.indexOf('=');
    if (eq < 0) {
      continue;
    }
    final key = trimmed.substring(0, eq);
    final value = trimmed.substring(eq + 1);
    if (key == 't' && RegExp(r'^\d+$').hasMatch(value)) {
      // tryParse: digits past int's range are a bad header, not an exception
      timestamp = int.tryParse(value);
    }
    if (key == 'v1' && value.isNotEmpty) {
      signatures.add(value);
    }
  }
  if (timestamp == null || signatures.isEmpty) {
    return false;
  }
  final current = (now ?? DateTime.now()).millisecondsSinceEpoch / 1000;
  if ((current - timestamp).abs() > tolerance.inMilliseconds / 1000) {
    return false;
  }
  final expected = webhookSignature(secret, timestamp, rawBody);
  return signatures.any((signature) => _equal(signature, expected));
}

/// The `v1` signature QRdx sends for `rawBody` at `timestamp` (Unix
/// seconds): hex HMAC-SHA256 of `<timestamp>.<raw body>`. For tests that
/// sign their own payloads.
String webhookSignature(String secret, int timestamp, List<int> rawBody) {
  final hmac = Hmac(sha256, utf8.encode(secret));
  return hmac.convert([...utf8.encode('$timestamp.'), ...rawBody]).toString();
}

// Constant time for strings of the same length.
bool _equal(String a, String b) {
  if (a.length != b.length) {
    return false;
  }
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.codeUnitAt(i) ^ b.codeUnitAt(i);
  }
  return diff == 0;
}
