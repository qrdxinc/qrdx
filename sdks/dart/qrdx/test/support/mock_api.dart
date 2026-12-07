// A mock QRdx API built from apps/app/public/openapi.json: each operation
// answers with the example the document gives for its success response,
// after the checks a real server would make first (a key where the
// operation needs one, required query parameters and body fields). No
// network, no real key.

import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

/// The OpenAPI document, from this package's folder.
final Map<String, Object?> openApi =
    jsonDecode(File('../../../apps/app/public/openapi.json').readAsStringSync())
        as Map<String, Object?>;

/// One operation of the document.
class Operation {
  Operation(this.method, this.path, this.spec);

  /// `GET`, `POST`…
  final String method;

  /// The path template, such as `/codes/{id}`.
  final String path;

  /// The operation object.
  final Map<String, Object?> spec;

  /// The `operationId`.
  String get id => spec['operationId']! as String;

  RegExp get _pattern => RegExp(
      '^${path.replaceAllMapped(RegExp(r'\{[^}]+\}'), (_) => '[^/]+')}\$');

  bool matches(String method, String path) =>
      method == this.method && _pattern.hasMatch(path);
}

/// Every operation in the document.
final List<Operation> operations = [
  for (final pathEntry in (openApi['paths']! as Map).entries)
    for (final opEntry in (pathEntry.value as Map).entries)
      if (const ['get', 'post', 'put', 'patch', 'delete'].contains(opEntry.key))
        Operation(
            (opEntry.key as String).toUpperCase(),
            pathEntry.key as String,
            (opEntry.value as Map).cast<String, Object?>()),
];

/// A request the mock answered, with the operation it matched.
class Recorded {
  Recorded(this.request, this.operation, this.body);
  final http.Request request;
  final Operation operation;
  final Object? body;
}

Map<String, Object?> _resolve(Object? schema) {
  final map = (schema as Map).cast<String, Object?>();
  final ref = map[r'$ref'] as String?;
  if (ref == null) {
    return map;
  }
  final name = ref.split('/').last;
  final group = ref.contains('/responses/') ? 'responses' : 'schemas';
  return _resolve(((openApi['components']! as Map)[group]! as Map)[name]);
}

http.Response _error(int status, String code, String message) => http.Response(
      jsonEncode({'code': code, 'message': message, 'status': status}),
      status,
      headers: {'content-type': 'application/json'},
    );

/// The mock API, recording what it was sent into `log`. `basePath` is the
/// base URL's path the client sends before each operation path.
MockClient mockApi(List<Recorded> log, {String basePath = '/v1'}) {
  return MockClient((request) async {
    final path = request.url.path.substring(basePath.length);
    final matches =
        operations.where((op) => op.matches(request.method, path)).toList();
    // `/hooks/sample` before `/hooks/{id}`: the literal path wins
    matches.sort((a, b) =>
        '{'.allMatches(a.path).length.compareTo('{'.allMatches(b.path).length));
    if (matches.isEmpty) {
      return _error(404, 'NOT_FOUND', 'No such endpoint');
    }
    final op = matches.first;
    final body = request.body.isEmpty ? null : jsonDecode(request.body);
    log.add(Recorded(request, op, body));

    final security = (op.spec['security'] as List?) ?? const [];
    final keyless =
        security.isEmpty || security.any((option) => (option as Map).isEmpty);
    if (!keyless && request.headers['authorization'] == null) {
      return _error(401, 'UNAUTHORIZED', 'Send an API key');
    }
    for (final raw in (op.spec['parameters'] as List?) ?? const []) {
      final param = _resolve(raw);
      if (param['in'] == 'query' &&
          param['required'] == true &&
          !request.url.queryParameters.containsKey(param['name'])) {
        return _error(400, 'VALIDATION_ERROR', 'Missing ${param['name']}');
      }
    }
    final requestBody = op.spec['requestBody'] as Map?;
    if (requestBody != null) {
      if (request.headers['content-type']?.startsWith('application/json') !=
          true) {
        return _error(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send JSON');
      }
      final schema = _resolve(((requestBody['content']
          as Map)['application/json'] as Map)['schema']);
      final required = (schema['required'] as List?) ?? const [];
      if (body is Map) {
        for (final field in required) {
          if (!body.containsKey(field)) {
            return _error(400, 'VALIDATION_ERROR', 'Missing $field');
          }
        }
      }
    }

    final responses = (op.spec['responses']! as Map).cast<String, Object?>();
    final status = responses.keys.firstWhere((code) => code.startsWith('2'));
    final response = _resolve(responses[status]);
    final content = (response['content'] as Map?)?.cast<String, Object?>();
    if (content == null) {
      return http.Response('', int.parse(status));
    }
    final type = content.keys.first;
    final media = (content[type]! as Map).cast<String, Object?>();
    Object? example = media['example'];
    final examples = (media['examples'] as Map?)?.cast<String, Object?>();
    if (example == null && examples != null) {
      var key = examples.keys.first;
      if (op.id == 'createCodes') {
        // A list answers with "several"; Prefer: return=minimal with the
        // CodeSummary examples, "oneMinimal" and "severalMinimal"
        key = body is List ? 'several' : 'one';
        if (request.headers['prefer']?.contains('return=minimal') == true) {
          key = '${key}Minimal';
        }
      }
      example = (examples[key]! as Map)['value'];
    }
    final text = example is String ? example : jsonEncode(example);
    return http.Response.bytes(utf8.encode(text), int.parse(status),
        headers: {'content-type': type});
  });
}
