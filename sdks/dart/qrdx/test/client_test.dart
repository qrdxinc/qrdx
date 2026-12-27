// QrdxClient against a mock API built from apps/app/public/openapi.json
// (test/support/mock_api.dart), with a fake key. Never the live API.

import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:qrdx/qrdx.dart';
import 'package:test/test.dart';

import 'support/mock_api.dart';

const fakeKey = 'qrdx_test0000000000000000000000000000000000';

void main() {
  late List<Recorded> log;
  late QrdxClient client;

  setUp(() {
    log = [];
    client = QrdxClient(
      apiKey: fakeKey,
      baseUrl: Uri.parse('https://api.test/v1'),
      httpClient: mockApi(log),
      sleep: (_) async {},
    );
  });

  test('calls every operation in the OpenAPI document', () async {
    final svg = await client.render('https://qrdx.dev',
        design: {'bodyPattern': 'rounded', 'fgColor': '#1d4ed8'},
        format: 'svg',
        size: 256);
    expect(svg.contentType, 'image/svg+xml');
    expect(svg.text, startsWith('<svg'));
    final renderQuery = log.last.request.url.queryParameters;
    expect(renderQuery['data'], 'https://qrdx.dev');
    expect(jsonDecode(renderQuery['style']!),
        {'bodyPattern': 'rounded', 'fgColor': '#1d4ed8'});
    expect(renderQuery['size'], '256');

    final items = await client.listCommunityItems(type: 'frame', limit: 2);
    expect(items.data, isNotEmpty);
    expect(items.data.first.id, contains(':'));
    final item = await client.getCommunityItem(items.data.first.id);
    expect(item.name, isNotEmpty);

    final codes = await client.listCodes(status: 'active', limit: 10);
    expect(codes.data.first.shortLink, startsWith('https://'));
    expect(codes.total, greaterThanOrEqualTo(codes.data.length));

    final created = await client.createCode(
        const QrdxCodeInput(destinationUrl: 'https://example.com/menu'),
        idempotencyKey: 'batch-1');
    expect(created.destinationUrl, 'https://example.com/menu');
    expect(log.last.request.headers['Idempotency-Key'], 'batch-1');
    expect(log.last.body, {'destinationUrl': 'https://example.com/menu'});

    final batch = await client.createCodes(const [
      QrdxCodeInput(destinationUrl: 'https://example.com/a'),
      QrdxCodeInput(destinationUrl: 'https://example.com/b', title: 'B'),
    ]);
    expect(batch, isNotEmpty);
    expect(batch.first.scanCount, isA<int>());
    expect(log.last.request.headers['Prefer'], isNull);
    expect(log.last.body, isA<List<Object?>>());

    final code = await client.getCode(created.id);
    expect(code.id, created.id);
    final updated =
        await client.updateCode(created.id, {'title': 'Summer menu'});
    expect(updated.id, isNotEmpty);
    expect(log.last.request.method, 'PATCH');
    expect((await client.deleteCode(created.id)).deleted, isTrue);

    final scans =
        await client.getCodeScans(created.id, range: '30d', limit: 10);
    expect(scans.total, greaterThanOrEqualTo(0));
    expect(log.last.request.url.queryParameters['range'], '30d');

    final health = await client.getCodeHealth(
        type: 'destination', severity: 'critical', limit: 20);
    expect(health.issues.first.fixUrl, startsWith('https://'));
    expect(log.last.request.url.path, '/v1/health');
    expect(log.last.request.url.queryParameters,
        {'type': 'destination', 'severity': 'critical', 'limit': '20'});

    final aliases = await client.listCodeAliases(created.id);
    expect(aliases.first.path, startsWith('/'));
    final alias = await client.addCodeAlias(created.id, '/r/abc');
    expect(alias.url, isNotEmpty);
    expect(log.last.body, {'path': '/r/abc'});
    expect(
        (await client.deleteCodeAlias(created.id, alias.id)).deleted, isTrue);

    final conversion = await client.createConversion(
        code: created.id, name: 'purchase', value: 49.9, currency: 'EUR');
    expect(conversion.codeId, isNotEmpty);

    final hooks = await client.listHooks();
    expect(hooks.first.events, isNotEmpty);
    final hook = await client
        .createHook('https://example.com/webhooks/qrdx', ['scan.created']);
    expect(hook.secret, isNotNull);
    expect(log.last.body, {
      'target_url': 'https://example.com/webhooks/qrdx',
      'events': ['scan.created']
    });
    expect((await client.getHook(hook.id)).id, isNotEmpty);
    await client.deleteHook(hook.id);
    final samples = await client.getHookSamples('scan.created');
    expect(samples.first.type, 'scan.created');
    final triggerSamples = await client.getTriggerSamples('new_scan');
    expect(triggerSamples.first.type, 'scan.created');
    final subscribed = await client.subscribeTrigger(
        'new_scan', 'https://example.com/webhooks/qrdx');
    expect(subscribed.secret, isNotNull);
    await client.unsubscribeTrigger('new_scan', subscribed.id);
    final action = await client.runAction('create_dynamic_code', {
      'destinationUrl': 'https://example.com/menu',
      'title': 'Spring menu',
    });
    expect(action['id'], isNotEmpty);

    final profile = await client.getProfile();
    expect(profile.email, contains('@'));
    final themes = await client.listThemes();
    expect(themes.first.style, isA<Map<String, Object?>>());
    expect((await client.getTheme(themes.first.id)).name, isNotEmpty);
    expect((await client.getBrandKit()).scanScoreMode, isNotEmpty);

    final barcodeSvg =
        await client.renderBarcode('ean13', '590123412345', type: 'svg');
    expect(barcodeSvg.text, contains('<svg'));
    final postedBarcode = await client
        .createBarcodeImage({'format': 'code128', 'data': 'QRDX-123'});
    expect(postedBarcode.contentType, 'image/svg+xml');

    final barcodes = await client.listBarcodes(status: 'active');
    expect(barcodes.data.first.formatLabel, isNotEmpty);
    final barcode = await client.createBarcode('ean13', '590123412345',
        title: 'Shelf label');
    expect(barcode.value, isNotEmpty);
    expect((await client.getBarcode(barcode.id)).id, isNotEmpty);
    expect((await client.updateBarcode(barcode.id, {'title': 'Aisle 4'})).id,
        isNotEmpty);
    // The first delete moves a barcode to the trash
    final trashed = await client.deleteBarcode(barcode.id);
    expect(trashed.deleted, isFalse);
    expect(trashed.trashed, isTrue);
    final savedImage = await client.getSavedBarcodeImage(barcode.id);
    expect(savedImage.contentType, 'image/svg+xml');

    final art = await client
        .createArt({'text': 'https://qrdx.dev', 'prompt': 'a lighthouse'});
    expect(art.imageUrl, startsWith('data:image/png;base64,'));
    // The document's example shortens the data URL; decoding is checked
    // below with a whole one
    expect(art.seed, isA<int>());
    final whole = QrdxArt({
      'data': {
        'imageUrl': 'data:image/png;base64,iVBORw0KGgo=',
        'seed': 1,
        'text': 'x',
      },
    });
    expect(whole.pngBytes.take(4), [0x89, 0x50, 0x4e, 0x47]);

    final called = {for (final r in log) r.operation.id};
    final all = {for (final op in operations) op.id};
    expect(all, hasLength(36));
    expect(called, all,
        reason: 'operations not called: ${all.difference(called)}');
    for (final r in log) {
      expect(r.request.headers['Authorization'], 'Bearer $fakeKey');
      expect(r.request.headers['User-Agent'], 'qrdx-dart/$qrdxPackageVersion');
    }
  });

  test('createCodesMinimal reads the 9-field minimal answer as summaries',
      () async {
    final summaries = await client.createCodesMinimal(
        const [QrdxCodeInput(destinationUrl: 'https://example.com/a')],
        idempotencyKey: 'batch-2');
    expect(log.last.request.headers['Prefer'], 'return=minimal');
    expect(log.last.request.headers['Idempotency-Key'], 'batch-2');
    expect(log.last.body, isA<List<Object?>>());

    // The mock answers with the document's severalMinimal example: exactly
    // CodeSummary's fields, which are the 9 the server writes.
    final schema = ((openApi['components']! as Map)['schemas']!
        as Map)['CodeSummary']! as Map;
    final fields = [
      'createdAt',
      'defaultShortLink',
      'destinationUrl',
      'id',
      'nfcLink',
      'shortLink',
      'slug',
      'status',
      'title',
    ];
    expect(((schema['properties']! as Map).keys.toList()..sort()), fields);
    final summary = summaries.single;
    expect(summary, isA<QrdxCodeSummary>());
    expect(summary, isNot(isA<QrdxDynamicCode>()));
    expect(summary.json.keys.toList()..sort(), fields);
    // Every getter reads a field the answer has
    expect(summary.id, isNotEmpty);
    expect(summary.slug, isNotEmpty);
    expect(summary.shortLink, startsWith('https://'));
    expect(summary.defaultShortLink, anyOf(isNull, startsWith('https://')));
    expect(summary.nfcLink, endsWith('?nfc'));
    expect(summary.destinationUrl, startsWith('https://'));
    expect(summary.title, anyOf(isNull, isA<String>()));
    expect(summary.status, 'active');
    expect(summary.createdAt.isUtc, isTrue);
  });

  test('a code on a custom domain reads its domain as a QrdxCodeDomain',
      () async {
    // The document's Code.domain: an object with these fields, or null.
    final code =
        ((openApi['components']! as Map)['schemas']! as Map)['Code']! as Map;
    final domainSchema =
        ((code['properties']! as Map)['domain']! as Map)['anyOf']! as List;
    final object = domainSchema
        .cast<Map<String, Object?>>()
        .singleWhere((s) => s['type'] == 'object');
    expect(((object['properties']! as Map).keys.toList()..sort()),
        ['hostname', 'id', 'verified']);
    expect(
        domainSchema
            .cast<Map<String, Object?>>()
            .any((s) => s['type'] == 'null'),
        isTrue);

    // The example code (domain null), then the same code on a domain.
    final fetched = await client.getCode('cm5code0spring0menu00001');
    expect(fetched.json.containsKey('domain'), isTrue);
    expect(fetched.domain, isNull);

    final onDomain = QrdxDynamicCode({
      ...fetched.json,
      'domain': {
        'id': 'cm5domain0go0example0001',
        'hostname': 'go.example.com',
        'verified': true,
      },
    });
    final domain = onDomain.domain!;
    expect(domain, isA<QrdxCodeDomain>());
    expect(domain.id, 'cm5domain0go0example0001');
    expect(domain.hostname, 'go.example.com');
    expect(domain.verified, isTrue);
  });

  test('link previews: read from a code, sent on create and update', () async {
    // The document's Code.linkPreview: an object with these fields, or null.
    final code =
        ((openApi['components']! as Map)['schemas']! as Map)['Code']! as Map;
    final previewSchema =
        ((code['properties']! as Map)['linkPreview']! as Map)['anyOf']! as List;
    final object = previewSchema
        .cast<Map<String, Object?>>()
        .singleWhere((s) => s['type'] == 'object');
    expect(((object['properties']! as Map).keys.toList()..sort()),
        ['description', 'image', 'title']);

    final fetched = await client.getCode('cm5code0spring0menu00001');
    final example =
        (fetched.json['linkPreview']! as Map).cast<String, Object?>();
    expect(fetched.linkPreview, QrdxLinkPreview.fromJson(example));
    expect(fetched.linkPreview!.title, example['title']);
    expect(QrdxDynamicCode({...fetched.json, 'linkPreview': null}).linkPreview,
        isNull);

    const preview = QrdxLinkPreview(
        title: 'Spring menu', image: 'https://example.com/card.png');
    await client.createCode(const QrdxCodeInput(
        destinationUrl: 'https://example.com', linkPreview: preview));
    expect((log.last.body! as Map)['linkPreview'], {
      'title': 'Spring menu',
      'description': null,
      'image': 'https://example.com/card.png',
    });
    await client.updateCode('c1', {'linkPreview': preview.toJson()});
    expect(log.last.operation.id, 'updateCode');
    expect((log.last.body! as Map)['linkPreview'], preview.toJson());
    await client.updateCode('c1', {'linkPreview': null});
    expect(log.last.body, {'linkPreview': null});
  });

  test('age gates: read from a code, sent on create and update', () async {
    // The document's Code.ageGate: an object with these fields, or null.
    final code =
        ((openApi['components']! as Map)['schemas']! as Map)['Code']! as Map;
    Map<String, Object?> objectOf(Object? schema) =>
        ((schema! as Map)['anyOf']! as List)
            .cast<Map<String, Object?>>()
            .singleWhere((s) => s['type'] == 'object');
    List<String> keysOf(Map<String, Object?> object) =>
        (object['properties']! as Map).keys.cast<String>().toList()..sort();
    final gateSchema = objectOf((code['properties']! as Map)['ageGate']);
    final gateProps = gateSchema['properties']! as Map;
    final noticeSchema = objectOf(gateProps['notice']);
    final noticeProps = noticeSchema['properties']! as Map;
    const gate = QrdxAgeGate(
      age: QrdxAgeGateAge(
        minimum: 21,
        answer: QrdxAgeGateAge.birthDate,
        underAgeUrl: 'https://example.com/young',
      ),
      notice: QrdxAgeGateNotice(
        message: 'Contains alcohol',
        title: 'Notice',
        checkbox: QrdxAgeGateCheckbox(label: 'I agree'),
        continueLabel: 'Go on',
        leave: QrdxAgeGateLeave(url: 'https://example.com', label: 'Back'),
      ),
      logo: 'https://example.com/logo.png',
    );
    final json = gate.toJson();
    expect(json.keys.toList()..sort(), keysOf(gateSchema));
    expect(
      (json['age']! as Map).keys.toList()..sort(),
      keysOf(objectOf(gateProps['age'])),
    );
    expect(
      (json['notice']! as Map).keys.toList()..sort(),
      keysOf(noticeSchema),
    );
    expect(
      ((json['notice']! as Map)['checkbox']! as Map).keys.toList()..sort(),
      keysOf(objectOf(noticeProps['checkbox'])),
    );
    expect(
      ((json['notice']! as Map)['leave']! as Map).keys.toList()..sort(),
      keysOf(objectOf(noticeProps['leave'])),
    );

    // Read back as sent, and none when the code has none
    final fetched = await client.getCode('cm5code0spring0menu00001');
    expect(fetched.ageGate, isNull);
    expect(QrdxDynamicCode({...fetched.json, 'ageGate': json}).ageGate, gate);

    await client.createCode(
      const QrdxCodeInput(destinationUrl: 'https://example.com', ageGate: gate),
    );
    expect((log.last.body! as Map)['ageGate'], json);
    await client.updateCode('c1', {'ageGate': gate.toJson()});
    expect(log.last.operation.id, 'updateCode');
    expect((log.last.body! as Map)['ageGate'], json);
    await client.updateCode('c1', {'ageGate': null});
    expect(log.last.body, {'ageGate': null});
  });

  test('pages through every code', () async {
    var served = 0;
    final pages = MockClient((request) async {
      final offset = int.parse(request.url.queryParameters['offset'] ?? '0');
      final limit = int.parse(request.url.queryParameters['limit']!);
      final data = [
        for (var i = offset; i < offset + limit && i < 5; i++) {'id': 'c$i'},
      ];
      served++;
      return http.Response(
          jsonEncode({
            'data': data,
            'pagination': {'total': 5, 'limit': limit, 'offset': offset},
          }),
          200);
    });
    final paged = QrdxClient(apiKey: fakeKey, httpClient: pages);
    final ids = await paged.listAllCodes(pageSize: 2).map((c) => c.id).toList();
    expect(ids, ['c0', 'c1', 'c2', 'c3', 'c4']);
    expect(served, 3);
  });

  test('getCodeHealth reads the report with every getter', () async {
    final report = await client.getCodeHealth();
    expect(log.last.request.url.queryParameters, isEmpty);
    final schemas =
        (openApi['components']! as Map)['schemas']! as Map<String, Object?>;
    Set<String> keys(Object? schema) =>
        ((schema! as Map)['properties']! as Map).keys.cast<String>().toSet();
    final reportSchema = schemas['HealthReport']! as Map;
    final reportProperties = reportSchema['properties']! as Map;
    // The example the mock answers with has every field of the schema
    expect(report.json.keys.toSet(), keys(reportSchema));
    expect(report.summary.json.keys.toSet(), keys(reportProperties['summary']));
    expect(report.issues.first.json.keys.toSet(), keys(schemas['HealthIssue']));
    expect(report.generatedAt.isUtc, isTrue);
    expect(report.total, greaterThanOrEqualTo(report.issues.length));
    expect(report.paused, isA<List<QrdxPausedCode>>());
    expect(report.url, endsWith('/health'));
    final summary = report.summary;
    expect(summary.healthy, lessThanOrEqualTo(summary.codes));
    expect(summary.healthyShare, inInclusiveRange(0, 1));
    expect(summary.issues.keys.toSet(), {'critical', 'warning', 'review'});
    expect(summary.paused, isA<int>());
    expect(summary.destinations['available'], isA<bool>());
    final issue = report.issues.first;
    expect(issue.codeId, isNotEmpty);
    expect(issue.title, anyOf(isNull, isA<String>()));
    expect(issue.shortLink, startsWith('https://'));
    final issueSchema =
        (schemas['HealthIssue']! as Map)['properties']! as Map<String, Object?>;
    List<Object?> enumOf(String name) =>
        (issueSchema[name]! as Map)['enum']! as List<Object?>;
    expect(enumOf('type'), contains(issue.type));
    expect(enumOf('reason'), contains(issue.reason));
    expect(enumOf('severity'), contains(issue.severity));
    expect(issue.message, isNotEmpty);
    expect(issue.detail, isA<Map<String, Object?>>());
    expect(issue.scans30d, anyOf(isNull, isA<int>()));
    expect(issue.fix['label'], isNotEmpty);
    final paused = QrdxPausedCode(const {
      'codeId': 'c1',
      'title': null,
      'shortLink': 'https://qrdx.dev/p1',
      'scans30d': null,
    });
    expect(paused.json.keys.toSet(),
        keys(((reportProperties['paused']! as Map)['items'])));
    expect([paused.codeId, paused.title, paused.shortLink, paused.scans30d],
        ['c1', null, 'https://qrdx.dev/p1', null]);
  });

  test('keyed operations without a key get a typed 401', () async {
    final anonymous = QrdxClient(
        baseUrl: Uri.parse('https://api.test/v1'), httpClient: mockApi(log));
    await expectLater(
      anonymous.listCodes(),
      throwsA(isA<QrdxAuthenticationException>()
          .having((e) => e.code, 'code', QrdxErrorCode.unauthorized)
          .having((e) => e.status, 'status', 401)),
    );
    // The image API needs no key
    expect((await anonymous.render('hello')).contentType, 'image/svg+xml');
    expect(log.last.request.headers.containsKey('Authorization'), isFalse);
  });

  group('errors and retries', () {
    http.Response error(int status, String code,
            {Map<String, String> headers = const {}, Object? data}) =>
        http.Response(
            jsonEncode({
              'code': code,
              'message': 'Something about $code',
              'status': status,
              if (data != null) 'data': data,
              'docs': 'https://qrdx.dev/docs/developers/errors',
            }),
            status,
            headers: {'content-type': 'application/json', ...headers});

    test('each status maps to its exception, with the body', () async {
      final cases = <int, (String, Matcher)>{
        400: ('VALIDATION_ERROR', isA<QrdxValidationException>()),
        401: ('INVALID_TOKEN', isA<QrdxAuthenticationException>()),
        402: ('PLAN_REQUIRED', isA<QrdxPaymentRequiredException>()),
        403: ('INSUFFICIENT_SCOPE', isA<QrdxPermissionException>()),
        404: ('NOT_FOUND', isA<QrdxNotFoundException>()),
        409: ('SLUG_TAKEN', isA<QrdxConflictException>()),
        413: ('PAYLOAD_TOO_LARGE', isA<QrdxRequestException>()),
        422: ('UNSAFE_DESTINATION', isA<QrdxRequestException>()),
      };
      for (final entry in cases.entries) {
        final c = QrdxClient(
          apiKey: fakeKey,
          httpClient:
              MockClient((_) async => error(entry.key, entry.value.$1, data: {
                    'details': [
                      {'path': 'destinationUrl', 'message': 'Required'},
                    ],
                  })),
          sleep: (_) async {},
        );
        try {
          await c.getCode('x');
          fail('expected an exception for ${entry.key}');
        } on QrdxApiException catch (e) {
          expect(e, entry.value.$2);
          expect(e.code, entry.value.$1);
          expect(e.status, entry.key);
          expect(e.message, 'Something about ${entry.value.$1}');
          expect(e.docs, 'https://qrdx.dev/docs/developers/errors');
          if (e is QrdxValidationException) {
            expect(e.details.single['path'], 'destinationUrl');
          }
        }
      }
    });

    test('429 waits Retry-After and retries, then succeeds', () async {
      final waits = <Duration>[];
      var calls = 0;
      final c = QrdxClient(
        apiKey: fakeKey,
        httpClient: MockClient((_) async {
          calls++;
          if (calls == 1) {
            return error(429, 'RATE_LIMITED', headers: {'retry-after': '7'});
          }
          return http.Response(
              jsonEncode({
                'data': {
                  'id': 'u1',
                  'name': 'A',
                  'email': 'a@example.com',
                  'image': null
                },
              }),
              200);
        }),
        sleep: (d) async => waits.add(d),
      );
      final profile = await c.getProfile();
      expect(profile.id, 'u1');
      expect(calls, 2);
      expect(waits, [const Duration(seconds: 7)]);
    });

    test('429 after every retry throws QrdxRateLimitException', () async {
      var calls = 0;
      final c = QrdxClient(
        apiKey: fakeKey,
        maxRetries: 2,
        httpClient: MockClient((_) async {
          calls++;
          return error(429, 'RATE_LIMITED', headers: {'retry-after': '1'});
        }),
        sleep: (_) async {},
      );
      await expectLater(
          c.listHooks(),
          throwsA(isA<QrdxRateLimitException>().having(
              (e) => e.retryAfter, 'retryAfter', const Duration(seconds: 1))));
      expect(calls, 3);
    });

    test('a GET is retried on 503 with backoff', () async {
      final waits = <Duration>[];
      var calls = 0;
      final c = QrdxClient(
        apiKey: fakeKey,
        httpClient: MockClient((_) async {
          calls++;
          return calls < 3
              ? error(503, 'SLUG_UNAVAILABLE')
              : http.Response(jsonEncode({'data': []}), 200);
        }),
        sleep: (d) async => waits.add(d),
      );
      expect(await c.listThemes(), isEmpty);
      expect(calls, 3);
      expect(waits, [
        const Duration(milliseconds: 500),
        const Duration(milliseconds: 1000),
      ]);
    });

    test('a POST without an idempotency key is not retried on 500', () async {
      var calls = 0;
      final c = QrdxClient(
        apiKey: fakeKey,
        httpClient: MockClient((_) async {
          calls++;
          return error(500, 'INTERNAL_ERROR');
        }),
        sleep: (_) async {},
      );
      await expectLater(
          c.createCode(
              const QrdxCodeInput(destinationUrl: 'https://a.example')),
          throwsA(isA<QrdxServerException>()));
      expect(calls, 1);
    });

    test('a POST with an idempotency key is retried on 500', () async {
      var calls = 0;
      final c = QrdxClient(
        apiKey: fakeKey,
        httpClient: MockClient((_) async {
          calls++;
          return error(500, 'INTERNAL_ERROR');
        }),
        sleep: (_) async {},
      );
      await expectLater(
          c.createCode(const QrdxCodeInput(destinationUrl: 'https://a.example'),
              idempotencyKey: 'k1'),
          throwsA(isA<QrdxServerException>()));
      expect(calls, 3);
    });

    test('a connection failure becomes QrdxConnectionException', () async {
      var calls = 0;
      final c = QrdxClient(
        apiKey: fakeKey,
        httpClient: MockClient((_) async {
          calls++;
          throw http.ClientException('connection refused');
        }),
        sleep: (_) async {},
      );
      await expectLater(
          c.getProfile(), throwsA(isA<QrdxConnectionException>()));
      expect(calls, 3);
    });
  });

  test('the base URL can point at a self-hosted server', () async {
    final selfHosted = QrdxClient(
      apiKey: fakeKey,
      baseUrl: Uri.parse('https://qr.example.com/api/v1'),
      httpClient: mockApi(log, basePath: '/api/v1'),
    );
    await selfHosted.getProfile();
    expect(log.last.request.url.toString(), 'https://qr.example.com/api/v1/me');
  });
}
