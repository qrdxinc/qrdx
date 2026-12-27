// A client for the QRdx REST API (https://api.qrdx.dev/v1, described by
// apps/app/public/openapi.json): all 36 operations, with an API key or
// OAuth token, retries on 429 and 5xx, typed models and typed errors.

import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'package:http/http.dart' as http;

import '../design.dart';
import 'errors.dart';
import 'models.dart';

/// The package's version, sent in the `User-Agent` header.
const String qrdxPackageVersion = '0.0.1';

/// Thrown when the API can't be reached (after retries).
class QrdxConnectionException implements Exception {
  /// An exception wrapping the transport error `cause`.
  QrdxConnectionException(this.cause);

  /// The underlying error.
  final Object cause;

  @override
  String toString() => 'QrdxConnectionException: $cause';
}

/// The QRdx REST API.
///
/// ```dart
/// final client = QrdxClient(apiKey: Platform.environment['QRDX_API_KEY']);
/// final code = await client.createCode(
///     const QrdxCodeInput(destinationUrl: 'https://example.com/menu'));
/// print(code.shortLink);
/// client.close();
/// ```
///
/// The image endpoints ([render], [renderBarcode], [createBarcodeImage])
/// and the community endpoints need no key. Requests that fail with 429 or
/// a 5xx are retried up to [maxRetries] times, waiting `Retry-After` when
/// the API sends it; 5xx and connection failures are retried only for
/// requests that are safe to repeat (GET, DELETE, PATCH, and POSTs with an
/// idempotency key).
class QrdxClient {
  /// A client. `apiKey` is a `qrdx_…` key or an OAuth access token; leave
  /// it out for the keyless endpoints. `baseUrl` defaults to
  /// `https://api.qrdx.dev/v1` (a self-hosted server serves the same
  /// routes at `https://<host>/api/v1`).
  QrdxClient({
    this.apiKey,
    Uri? baseUrl,
    http.Client? httpClient,
    this.maxRetries = 2,
    this.timeout = const Duration(seconds: 60),
    Future<void> Function(Duration)? sleep,
  })  : baseUrl = baseUrl ?? Uri.parse('https://api.qrdx.dev/v1'),
        _http = httpClient ?? http.Client(),
        _ownsHttp = httpClient == null,
        _sleep = sleep ?? Future<void>.delayed;

  /// The key or token sent as `Authorization: Bearer …`.
  final String? apiKey;

  /// The API's base URL, ending before the operation paths.
  final Uri baseUrl;

  /// Retries after the first attempt.
  final int maxRetries;

  /// How long one attempt may take.
  final Duration timeout;

  final http.Client _http;
  final bool _ownsHttp;
  final Future<void> Function(Duration) _sleep;

  /// Closes the HTTP client, unless it was passed in.
  void close() {
    if (_ownsHttp) {
      _http.close();
    }
  }

  // ---------------------------------------------------------------- images

  /// A QR code image from `GET /qr` (no key needed). `design` (a map of
  /// design JSON or a [QrdxDesign]) goes as `style`: the API draws every
  /// tier, frames, palettes and finishes included, from the fields of a
  /// saved theme. Logos go through `logoIcon` or `logoFileId`, not
  /// `imageSettings`. `format` is `svg` (the default), `png`, `webp`,
  /// `gif`, `bmp`, `ico`, `tiff`, `tiff-cmyk` or `eps`.
  Future<QrdxImage> render(
    String data, {
    Object? design,
    String? format,
    int? size,
    int? margin,
    String? item,
    String? frame,
    String? frameText,
    String? logoIcon,
    String? logoFileId,
  }) async {
    final style = designJson(design);
    final response = await _send('GET', '/qr', query: {
      'data': data,
      if (style.isNotEmpty) 'style': jsonEncode(style),
      if (format != null) 'format': format,
      if (size != null) 'size': '$size',
      if (margin != null) 'margin': '$margin',
      if (item != null) 'item': item,
      if (frame != null) 'frame': frame,
      if (frameText != null) 'frameText': frameText,
      if (logoIcon != null) 'logoIcon': logoIcon,
      if (logoFileId != null) 'logoFileId': logoFileId,
    });
    return _image(response);
  }

  /// A barcode image from `GET /barcode` (no key needed). `format` is the
  /// symbology (`ean13`, `code128`…); `type` the file (`svg`, `png`…).
  Future<QrdxImage> renderBarcode(
    String format,
    String data, {
    String? type,
    String? fg,
    String? bg,
    int? scale,
    num? height,
    int? quietZone,
    bool? text,
    int? rotate,
  }) async {
    final response = await _send('GET', '/barcode', query: {
      'format': format,
      'data': data,
      if (type != null) 'type': type,
      if (fg != null) 'fg': fg,
      if (bg != null) 'bg': bg,
      if (scale != null) 'scale': '$scale',
      if (height != null) 'height': '$height',
      if (quietZone != null) 'quietZone': '$quietZone',
      if (text != null) 'text': '$text',
      if (rotate != null) 'rotate': '$rotate',
    });
    return _image(response);
  }

  /// A barcode image from `POST /barcode` (no key needed), for data too
  /// long for a URL. `body` takes the same fields as [renderBarcode].
  Future<QrdxImage> createBarcodeImage(Map<String, Object?> body) async =>
      _image(await _send('POST', '/barcode', body: body));

  // ----------------------------------------------------------------- codes

  /// One page of the workspace's dynamic codes (`GET /codes`).
  Future<QrdxPage<QrdxDynamicCode>> listCodes(
      {String? status, String? q, int? limit, int? offset}) async {
    final json = await _json('GET', '/codes', query: {
      if (status != null) 'status': status,
      if (q != null) 'q': q,
      if (limit != null) 'limit': '$limit',
      if (offset != null) 'offset': '$offset',
    });
    return _page(json, QrdxDynamicCode.new);
  }

  /// Every dynamic code, page by page.
  Stream<QrdxDynamicCode> listAllCodes(
          {String? status, String? q, int pageSize = 100}) =>
      _paginate((offset) =>
          listCodes(status: status, q: q, limit: pageSize, offset: offset));

  /// Creates one dynamic code (`POST /codes`).
  Future<QrdxDynamicCode> createCode(QrdxCodeInput code,
      {String? idempotencyKey}) async {
    final json = await _json('POST', '/codes', body: code.toJson(), headers: {
      if (idempotencyKey != null) 'Idempotency-Key': idempotencyKey,
    });
    return QrdxDynamicCode(_data(json));
  }

  /// Creates up to 1,000 dynamic codes in one request (`POST /codes`, Pro
  /// and Business).
  Future<List<QrdxDynamicCode>> createCodes(List<QrdxCodeInput> codes,
          {String? idempotencyKey}) =>
      _createCodes(codes, QrdxDynamicCode.new,
          idempotencyKey: idempotencyKey, minimal: false);

  /// [createCodes] with `Prefer: return=minimal`: each code comes back as a
  /// [QrdxCodeSummary] (id, links, destination, title, status, creation
  /// time) instead of a full code, so a large batch answers faster and stays
  /// under the 4 MB a response can carry. [getCode] returns a code in full.
  Future<List<QrdxCodeSummary>> createCodesMinimal(List<QrdxCodeInput> codes,
          {String? idempotencyKey}) =>
      _createCodes(codes, QrdxCodeSummary.new,
          idempotencyKey: idempotencyKey, minimal: true);

  Future<List<T>> _createCodes<T>(
      List<QrdxCodeInput> codes, T Function(Map<String, Object?>) read,
      {required String? idempotencyKey, required bool minimal}) async {
    final json = await _json('POST', '/codes', body: [
      for (final c in codes) c.toJson()
    ], headers: {
      if (idempotencyKey != null) 'Idempotency-Key': idempotencyKey,
      if (minimal) 'Prefer': 'return=minimal',
    });
    return [
      for (final item in json['data']! as List)
        read((item as Map).cast<String, Object?>()),
    ];
  }

  /// One dynamic code (`GET /codes/{id}`).
  Future<QrdxDynamicCode> getCode(String id) async =>
      QrdxDynamicCode(_data(await _json('GET', '/codes/${_seg(id)}')));

  /// Changes a dynamic code (`PATCH /codes/{id}`): `destinationUrl`,
  /// `title`, `style`, `domainId`, `slug`, `linkPreview` (a
  /// [QrdxLinkPreview.toJson], or null to remove it), `ageGate` (a
  /// [QrdxAgeGate.toJson], or null to remove it), `archived`, `kind`,
  /// `pageId`, `page` or `preciseLocation`.
  Future<QrdxDynamicCode> updateCode(
          String id, Map<String, Object?> changes) async =>
      QrdxDynamicCode(
          _data(await _json('PATCH', '/codes/${_seg(id)}', body: changes)));

  /// Deletes a dynamic code (`DELETE /codes/{id}`).
  Future<QrdxDeleted> deleteCode(String id) async =>
      QrdxDeleted(_data(await _json('DELETE', '/codes/${_seg(id)}')));

  /// A code's scan analytics (`GET /codes/{id}/scans`). `range` is `7d`,
  /// `30d`, `90d`, `6m`, `365d`, `1095d` or `all`; `limit` adds individual
  /// scans, paged with `before`.
  Future<QrdxScanAnalytics> getCodeScans(String id,
          {String? range, int? limit, String? before}) async =>
      QrdxScanAnalytics(
          _data(await _json('GET', '/codes/${_seg(id)}/scans', query: {
        if (range != null) 'range': range,
        if (limit != null) 'limit': '$limit',
        if (before != null) 'before': before,
      })));

  /// The workspace's live codes that won't work for someone scanning them,
  /// the worst and most scanned first (`GET /health`), from QRdx's last
  /// checks: the request never visits a destination. `type` is
  /// `destination`, `domain`, `page`, `schedule`, `scan-limit` or `traffic`;
  /// `severity` is `critical`, `warning` or `review`; `limit` is 1 to 500
  /// (100 by default).
  Future<QrdxHealthReport> getCodeHealth(
          {String? type, String? severity, int? limit}) async =>
      QrdxHealthReport(_data(await _json('GET', '/health', query: {
        if (type != null) 'type': type,
        if (severity != null) 'severity': severity,
        if (limit != null) 'limit': '$limit',
      })));

  /// A code's path aliases (`GET /codes/{id}/aliases`).
  Future<List<QrdxPathAlias>> listCodeAliases(String id) async {
    final json = await _json('GET', '/codes/${_seg(id)}/aliases');
    return [
      for (final item in json['data']! as List)
        QrdxPathAlias((item as Map).cast<String, Object?>()),
    ];
  }

  /// Adds a path alias to a code on a custom domain
  /// (`POST /codes/{id}/aliases`).
  Future<QrdxPathAlias> addCodeAlias(String id, String path) async =>
      QrdxPathAlias(_data(await _json('POST', '/codes/${_seg(id)}/aliases',
          body: {'path': path})));

  /// Removes a path alias (`DELETE /codes/{id}/aliases/{aliasId}`).
  Future<QrdxDeleted> deleteCodeAlias(String id, String aliasId) async =>
      QrdxDeleted(_data(await _json(
          'DELETE', '/codes/${_seg(id)}/aliases/${_seg(aliasId)}')));

  // ----------------------------------------------------------- conversions

  /// Reports a conversion (`POST /conversions`, Business). Send the scan's
  /// `sid` or the code id as `code`; an `id` (your order id) makes retries
  /// safe.
  Future<QrdxConversion> createConversion({
    String? sid,
    String? code,
    String? name,
    Object? value,
    String? currency,
    String? id,
    Map<String, Object?>? metadata,
  }) async =>
      QrdxConversion(await _json('POST', '/conversions',
          body: {
            if (sid != null) 'sid': sid,
            if (code != null) 'code': code,
            if (name != null) 'name': name,
            if (value != null) 'value': value,
            if (currency != null) 'currency': currency,
            if (id != null) 'id': id,
            if (metadata != null) 'metadata': metadata,
          },
          idempotent: id != null));

  // ----------------------------------------------------------------- hooks

  /// The workspace's webhook endpoints and hooks (`GET /hooks`).
  Future<List<QrdxHook>> listHooks() async {
    final json = await _json('GET', '/hooks');
    return [
      for (final item in json['data']! as List)
        QrdxHook((item as Map).cast<String, Object?>()),
    ];
  }

  /// Subscribes `targetUrl` to `events` (`POST /hooks`, Business). The
  /// result carries the signing secret, shown only here.
  Future<QrdxHook> createHook(String targetUrl, List<String> events) async =>
      QrdxHook(await _json('POST', '/hooks',
          body: {'target_url': targetUrl, 'events': events}));

  /// One hook (`GET /hooks/{id}`).
  Future<QrdxHook> getHook(String id) async =>
      QrdxHook(_data(await _json('GET', '/hooks/${_seg(id)}')));

  /// Unsubscribes a hook (`DELETE /hooks/{id}`).
  Future<void> deleteHook(String id) async {
    await _send('DELETE', '/hooks/${_seg(id)}');
  }

  /// Recent example payloads for `event` (`GET /hooks/sample`).
  Future<List<QrdxWebhookEvent>> getHookSamples(String event) async {
    final response =
        await _send('GET', '/hooks/sample', query: {'event': event});
    return [
      for (final item in jsonDecode(response.body) as List)
        QrdxWebhookEvent((item as Map).cast<String, Object?>()),
    ];
  }

  /// Sample payloads for a named Zapier or Make trigger.
  Future<List<QrdxWebhookEvent>> getTriggerSamples(String trigger) async {
    final response = await _send('GET', '/hooks/triggers/${_seg(trigger)}');
    return [
      for (final item in jsonDecode(response.body) as List)
        QrdxWebhookEvent((item as Map).cast<String, Object?>()),
    ];
  }

  /// Subscribes `targetUrl` to one named trigger. The result carries the
  /// signing secret, shown only here.
  Future<QrdxHook> subscribeTrigger(String trigger, String targetUrl) async =>
      QrdxHook(await _json('POST', '/hooks/triggers/${_seg(trigger)}',
          body: {'target_url': targetUrl}));

  /// Unsubscribes a named trigger.
  Future<void> unsubscribeTrigger(String trigger, String id) async {
    await _send('DELETE', '/hooks/triggers/${_seg(trigger)}/${_seg(id)}');
  }

  /// Runs one Zapier or Make action (`POST /actions/{action}`).
  Future<Map<String, Object?>> runAction(
      String action, Map<String, Object?> body) async {
    return _data(await _json('POST', '/actions/${_seg(action)}', body: body));
  }

  // ------------------------------------------------------- profile, themes

  /// The user the key or token acts as (`GET /me`).
  Future<QrdxProfile> getProfile() async =>
      QrdxProfile(_data(await _json('GET', '/me')));

  /// The workspace's saved themes (`GET /themes`).
  Future<List<QrdxTheme>> listThemes() async {
    final json = await _json('GET', '/themes');
    return [
      for (final item in json['data']! as List)
        QrdxTheme((item as Map).cast<String, Object?>()),
    ];
  }

  /// One saved theme (`GET /themes/{themeId}`).
  Future<QrdxTheme> getTheme(String themeId) async =>
      QrdxTheme(_data(await _json('GET', '/themes/${_seg(themeId)}')));

  /// The workspace Brand Kit (`GET /brand-kit`).
  Future<QrdxBrandKit> getBrandKit() async =>
      QrdxBrandKit(_data(await _json('GET', '/brand-kit')));

  // -------------------------------------------------------------- barcodes

  /// One page of saved barcodes (`GET /barcodes`).
  Future<QrdxPage<QrdxBarcode>> listBarcodes({
    String? status,
    String? q,
    String? format,
    String? folderId,
    int? limit,
    int? offset,
  }) async {
    final json = await _json('GET', '/barcodes', query: {
      if (status != null) 'status': status,
      if (q != null) 'q': q,
      if (format != null) 'format': format,
      if (folderId != null) 'folderId': folderId,
      if (limit != null) 'limit': '$limit',
      if (offset != null) 'offset': '$offset',
    });
    return _page(json, QrdxBarcode.new);
  }

  /// Every saved barcode, page by page.
  Stream<QrdxBarcode> listAllBarcodes(
          {String? status, String? q, String? format, int pageSize = 100}) =>
      _paginate((offset) => listBarcodes(
          status: status,
          q: q,
          format: format,
          limit: pageSize,
          offset: offset));

  /// Saves a barcode (`POST /barcodes`): `format` and `value`, with
  /// optional `title`, `options` and `folderId`.
  Future<QrdxBarcode> createBarcode(
    String format,
    String value, {
    String? title,
    Map<String, Object?>? options,
    String? folderId,
  }) async =>
      QrdxBarcode(_data(await _json('POST', '/barcodes', body: {
        if (title != null) 'title': title,
        'format': format,
        'value': value,
        if (options != null) 'options': options,
        if (folderId != null) 'folderId': folderId,
      })));

  /// One saved barcode (`GET /barcodes/{id}`).
  Future<QrdxBarcode> getBarcode(String id) async =>
      QrdxBarcode(_data(await _json('GET', '/barcodes/${_seg(id)}')));

  /// Changes a saved barcode (`PATCH /barcodes/{id}`).
  Future<QrdxBarcode> updateBarcode(
          String id, Map<String, Object?> changes) async =>
      QrdxBarcode(
          _data(await _json('PATCH', '/barcodes/${_seg(id)}', body: changes)));

  /// Moves a saved barcode to the trash, or deletes it from there
  /// (`DELETE /barcodes/{id}`).
  Future<QrdxDeleted> deleteBarcode(String id) async =>
      QrdxDeleted(_data(await _json('DELETE', '/barcodes/${_seg(id)}')));

  /// A saved barcode's image (`GET /barcodes/{id}/image`).
  Future<QrdxImage> getSavedBarcodeImage(String id,
          {String? type, int? scale}) async =>
      _image(await _send('GET', '/barcodes/${_seg(id)}/image', query: {
        if (type != null) 'type': type,
        if (scale != null) 'scale': '$scale',
      }));

  // ---------------------------------------------------------------- AI art

  /// AI art that scans (`POST /art`): send `text` or a dynamic code's id as
  /// `code`, plus the options in the API reference (`prompt`, `mode`,
  /// `style`, `visibility`, `creativity`, `seed`…). Uses an AI art credit.
  Future<QrdxArt> createArt(Map<String, Object?> body) async =>
      QrdxArt(await _json('POST', '/art', body: body));

  // ------------------------------------------------------------- community

  /// One page of community items (`GET /community/items`, no key needed).
  Future<QrdxPage<QrdxCommunityItem>> listCommunityItems(
      {String? type, String? q, String? tag, int? limit, int? offset}) async {
    final json = await _json('GET', '/community/items', query: {
      if (type != null) 'type': type,
      if (q != null) 'q': q,
      if (tag != null) 'tag': tag,
      if (limit != null) 'limit': '$limit',
      if (offset != null) 'offset': '$offset',
    });
    return _page(json, QrdxCommunityItem.new);
  }

  /// One community item with its design (`GET /community/items/{id}`).
  Future<QrdxCommunityItem> getCommunityItem(String id) async =>
      QrdxCommunityItem(
          _data(await _json('GET', '/community/items/${_seg(id)}')));

  // ------------------------------------------------------------- transport

  static String _seg(String value) => Uri.encodeComponent(value);

  static Map<String, Object?> _data(Map<String, Object?> json) =>
      (json['data']! as Map).cast<String, Object?>();

  static QrdxPage<T> _page<T>(
      Map<String, Object?> json, T Function(Map<String, Object?>) make) {
    final pagination = (json['pagination']! as Map).cast<String, Object?>();
    return QrdxPage<T>(
      [
        for (final item in json['data']! as List)
          make((item as Map).cast<String, Object?>()),
      ],
      total: (pagination['total']! as num).toInt(),
      limit: (pagination['limit']! as num).toInt(),
      offset: (pagination['offset']! as num).toInt(),
    );
  }

  static Stream<T> _paginate<T>(
      Future<QrdxPage<T>> Function(int offset) fetch) async* {
    var offset = 0;
    while (true) {
      final page = await fetch(offset);
      for (final item in page.data) {
        yield item;
      }
      if (page.data.isEmpty || !page.hasMore) {
        return;
      }
      offset += page.data.length;
    }
  }

  static QrdxImage _image(http.Response response) => QrdxImage(
      response.bodyBytes,
      (response.headers['content-type'] ?? 'application/octet-stream')
          .split(';')
          .first
          .trim());

  Future<Map<String, Object?>> _json(String method, String path,
      {Map<String, String>? query,
      Object? body,
      Map<String, String>? headers,
      bool idempotent = false}) async {
    final response = await _send(method, path,
        query: query, body: body, headers: headers, idempotent: idempotent);
    if (response.body.isEmpty) {
      return const {};
    }
    return (jsonDecode(response.body) as Map).cast<String, Object?>();
  }

  Future<http.Response> _send(
    String method,
    String path, {
    Map<String, String>? query,
    Object? body,
    Map<String, String>? headers,
    bool idempotent = false,
  }) async {
    final uri = baseUrl.replace(
      path: '${baseUrl.path.replaceFirst(RegExp(r'/$'), '')}$path',
      queryParameters: query == null || query.isEmpty ? null : query,
    );
    final requestHeaders = <String, String>{
      'Accept': 'application/json, image/*;q=0.9, */*;q=0.8',
      'User-Agent': 'qrdx-dart/$qrdxPackageVersion',
      if (apiKey != null && apiKey!.isNotEmpty)
        'Authorization': 'Bearer $apiKey',
      if (body != null) 'Content-Type': 'application/json',
      ...?headers,
    };
    final safeToRepeat = method == 'GET' ||
        method == 'DELETE' ||
        method == 'PATCH' ||
        idempotent ||
        requestHeaders.containsKey('Idempotency-Key');
    final encoded = body == null ? null : jsonEncode(body);

    for (var attempt = 0;; attempt++) {
      http.Response response;
      try {
        final request = http.Request(method, uri)
          ..headers.addAll(requestHeaders);
        if (encoded != null) {
          request.body = encoded;
        }
        response = await http.Response.fromStream(
            await _http.send(request).timeout(timeout));
      } on Exception catch (error) {
        if (safeToRepeat && attempt < maxRetries) {
          await _sleep(_backoff(attempt));
          continue;
        }
        throw QrdxConnectionException(error);
      }
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return response;
      }
      final retryAfter = _retryAfter(response.headers['retry-after']);
      final retryable = response.statusCode == 429 ||
          (response.statusCode >= 500 && safeToRepeat);
      if (retryable && attempt < maxRetries) {
        await _sleep(retryAfter ?? _backoff(attempt));
        continue;
      }
      Map<String, Object?>? errorBody;
      try {
        final decoded = jsonDecode(response.body);
        if (decoded is Map) {
          errorBody = decoded.cast<String, Object?>();
        }
      } on FormatException {
        errorBody = null;
      }
      throw QrdxApiException.fromResponse(
          response.statusCode, errorBody, retryAfter);
    }
  }

  static Duration _backoff(int attempt) =>
      Duration(milliseconds: 500 * math.pow(2, attempt).toInt());

  static Duration? _retryAfter(String? header) {
    if (header == null || header.isEmpty) {
      return null;
    }
    final seconds = num.tryParse(header.trim());
    if (seconds != null) {
      return Duration(milliseconds: (seconds * 1000).round());
    }
    try {
      final wait = _parseHttpDate(header).difference(DateTime.now().toUtc());
      return wait.isNegative ? Duration.zero : wait;
    } on FormatException {
      return null;
    }
  }

  // RFC 7231 IMF-fixdate, e.g. "Wed, 21 Oct 2026 07:28:00 GMT"
  static DateTime _parseHttpDate(String value) {
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', //
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    final m =
        RegExp(r'^\w{3}, (\d{2}) (\w{3}) (\d{4}) (\d{2}):(\d{2}):(\d{2}) GMT$')
            .firstMatch(value.trim());
    if (m == null || !months.contains(m[2])) {
      throw FormatException('Not an HTTP date', value);
    }
    return DateTime.utc(int.parse(m[3]!), months.indexOf(m[2]!) + 1,
        int.parse(m[1]!), int.parse(m[4]!), int.parse(m[5]!), int.parse(m[6]!));
  }
}
