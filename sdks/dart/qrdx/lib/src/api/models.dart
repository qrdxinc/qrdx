// Typed views of the QRdx API's JSON (apps/app/public/openapi.json). Each
// model keeps the whole response in `json`, so a field the API adds later
// is still there before this package has a getter for it.

import 'dart:convert' show base64Decode, jsonEncode, utf8;
import 'dart:typed_data';

/// A JSON object from the API, with typed getters on the subclasses.
abstract class QrdxModel {
  /// A model over `json`.
  QrdxModel(this.json);

  /// The object exactly as the API sent it.
  final Map<String, Object?> json;

  String _string(String key) => json[key] as String;
  String? _stringOrNull(String key) => json[key] as String?;
  int _int(String key) => (json[key] as num).toInt();
  bool _bool(String key) => json[key] as bool;
  DateTime? _date(String key) {
    final value = json[key];
    return value is String ? DateTime.parse(value) : null;
  }

  @override
  String toString() => '$runtimeType(${jsonEncode(json)})';
}

/// One page of a list endpoint.
class QrdxPage<T> {
  /// A page.
  QrdxPage(this.data,
      {required this.total, required this.limit, required this.offset});

  /// The items on this page.
  final List<T> data;

  /// Items across every page.
  final int total;

  /// The page size asked for.
  final int limit;

  /// Items skipped before this page.
  final int offset;

  /// Whether a later page has more items.
  bool get hasMore => offset + data.length < total;
}

/// An image from the image API: its bytes and content type.
class QrdxImage {
  /// An image.
  QrdxImage(this.bytes, this.contentType);

  /// The file's bytes.
  final Uint8List bytes;

  /// `image/svg+xml`, `image/png` and so on.
  final String contentType;

  /// The bytes as text (for SVG and EPS).
  String get text => utf8.decode(bytes);
}

/// A created code as [QrdxClient.createCodesMinimal] returns it (the API's
/// `CodeSummary`, for `Prefer: return=minimal`): its id, links, destination,
/// title, status and creation time. A [QrdxDynamicCode] has these and the
/// rest of the code.
class QrdxCodeSummary extends QrdxModel {
  /// A code summary from its JSON.
  QrdxCodeSummary(super.json);

  /// Code id.
  String get id => _string('id');

  /// Back-half of the short link.
  String get slug => _string('slug');

  /// The link the QR code encodes.
  String get shortLink => _string('shortLink');

  /// `https://qrdx.dev/q/<slug>`, or null on a custom domain's own back-half.
  String? get defaultShortLink => _stringOrNull('defaultShortLink');

  /// `shortLink` with `?nfc`, for NFC tags.
  String get nfcLink => _string('nfcLink');

  /// Where a scan sends people.
  String get destinationUrl => _string('destinationUrl');

  /// Name shown in the dashboard.
  String? get title => _stringOrNull('title');

  /// `active`, `archived` or `disabled`.
  String get status => _string('status');

  /// Created.
  DateTime get createdAt => _date('createdAt')!;
}

/// The custom domain a code lives on ([QrdxDynamicCode.domain]).
class QrdxCodeDomain extends QrdxModel {
  /// A custom domain from its JSON.
  QrdxCodeDomain(super.json);

  /// Domain id: the `domainId` a code input takes.
  String get id => _string('id');

  /// The domain's host name, such as `go.example.com`.
  String get hostname => _string('hostname');

  /// Whether its DNS is verified, so short links use it.
  bool get verified => _bool('verified');
}

/// A dynamic QR code (the API's `Code`).
class QrdxDynamicCode extends QrdxCodeSummary {
  /// A code from its JSON.
  QrdxDynamicCode(super.json);

  /// The custom domain the code lives on, or null.
  QrdxCodeDomain? get domain {
    final value = json['domain'];
    return value is Map ? QrdxCodeDomain(value.cast<String, Object?>()) : null;
  }

  /// What the code points to, such as `url`.
  String get contentType => _string('contentType');

  /// `redirect` or `page`.
  String get kind => _string('kind');

  /// The hosted page a `page` code opens.
  String? get pageId => _stringOrNull('pageId');

  /// The design, as design JSON, or null.
  Map<String, Object?>? get style =>
      (json['style'] as Map?)?.cast<String, Object?>();

  /// Scans so far.
  int get scanCount => _int('scanCount');

  /// The last scan, or null.
  DateTime? get lastScannedAt => _date('lastScannedAt');

  /// When it was archived, or null.
  DateTime? get archivedAt => _date('archivedAt');

  /// Last changed.
  DateTime get updatedAt => _date('updatedAt')!;

  /// The workspace that owns the code.
  String? get organizationId => _stringOrNull('organizationId');

  /// Whether scanners are asked for their precise location.
  bool get preciseLocation => _bool('preciseLocation');

  /// The card chat and social apps show when the short link is shared, or
  /// null when the code has none.
  QrdxLinkPreview? get linkPreview {
    final value = json['linkPreview'];
    return value is Map
        ? QrdxLinkPreview.fromJson(value.cast<String, Object?>())
        : null;
  }

  /// The screen shown before the code opens, or null when it has none.
  QrdxAgeGate? get ageGate {
    final value = json['ageGate'];
    return value is Map
        ? QrdxAgeGate.fromJson(value.cast<String, Object?>())
        : null;
  }

  /// Frozen over a Free limit: redirects, but can't be changed.
  bool get frozen => _bool('frozen');
}

Map<String, Object?>? _map(Object? value) =>
    value is Map ? value.cast<String, Object?>() : null;

/// A screen shown before a code opens (the API's `ageGate`, Pro and
/// Business): a question about the visitor's age, a notice they accept, or
/// both. Visitors answer for themselves: it isn't an ID check. A gate with
/// neither part is stored as none.
///
/// Send one with [QrdxCodeInput.ageGate], or in [QrdxClient.updateCode] as
/// `{'ageGate': gate.toJson()}` (`{'ageGate': null}` removes it).
class QrdxAgeGate {
  /// An age gate.
  const QrdxAgeGate({this.age, this.notice, this.logo});

  /// An age gate from the API's JSON.
  factory QrdxAgeGate.fromJson(Map<String, Object?> json) {
    final age = _map(json['age']);
    final notice = _map(json['notice']);
    return QrdxAgeGate(
      age: age == null ? null : QrdxAgeGateAge.fromJson(age),
      notice: notice == null ? null : QrdxAgeGateNotice.fromJson(notice),
      logo: json['logo'] as String?,
    );
  }

  /// The age question, or null for none.
  final QrdxAgeGateAge? age;

  /// A notice the visitor accepts, or null for none.
  final QrdxAgeGateNotice? notice;

  /// A full https:// link to an image shown at the top, or null for none.
  final String? logo;

  /// The JSON the API takes.
  Map<String, Object?> toJson() => {
        'age': age?.toJson(),
        'notice': notice?.toJson(),
        'logo': logo,
      };

  @override
  bool operator ==(Object other) =>
      other is QrdxAgeGate &&
      other.age == age &&
      other.notice == notice &&
      other.logo == logo;

  @override
  int get hashCode => Object.hash(age, notice, logo);

  @override
  String toString() => 'QrdxAgeGate(${jsonEncode(toJson())})';
}

/// An age gate's question.
class QrdxAgeGateAge {
  /// A question that lets visitors aged [minimum] or older continue.
  const QrdxAgeGateAge({
    required this.minimum,
    this.answer = yesNo,
    this.underAgeUrl,
  });

  /// An age question from the API's JSON.
  factory QrdxAgeGateAge.fromJson(Map<String, Object?> json) => QrdxAgeGateAge(
        minimum: (json['minimum']! as num).toInt(),
        answer: json['answer'] as String? ?? yesNo,
        underAgeUrl: json['underAgeUrl'] as String?,
      );

  /// Yes and No buttons.
  static const yesNo = 'yes-no';

  /// A date of birth, worked out in the visitor's browser and never sent.
  /// Browsers without JavaScript get the Yes and No buttons.
  static const birthDate = 'birth-date';

  /// The youngest age that may continue, 13 to 99.
  final int minimum;

  /// How visitors answer: [yesNo] or [birthDate].
  final String answer;

  /// Where an under-age visitor goes (https), or null for a "This content
  /// isn't available" screen.
  final String? underAgeUrl;

  /// The JSON the API takes.
  Map<String, Object?> toJson() => {
        'minimum': minimum,
        'answer': answer,
        'underAgeUrl': underAgeUrl,
      };

  @override
  bool operator ==(Object other) =>
      other is QrdxAgeGateAge &&
      other.minimum == minimum &&
      other.answer == answer &&
      other.underAgeUrl == underAgeUrl;

  @override
  int get hashCode => Object.hash(minimum, answer, underAgeUrl);

  @override
  String toString() => 'QrdxAgeGateAge(${jsonEncode(toJson())})';
}

/// A notice the visitor accepts before the code opens.
class QrdxAgeGateNotice {
  /// A notice that shows [message].
  const QrdxAgeGateNotice({
    required this.message,
    this.title,
    this.checkbox,
    this.continueLabel,
    this.leave,
  });

  /// A notice from the API's JSON.
  factory QrdxAgeGateNotice.fromJson(Map<String, Object?> json) {
    final checkbox = _map(json['checkbox']);
    final leave = _map(json['leave']);
    return QrdxAgeGateNotice(
      message: json['message']! as String,
      title: json['title'] as String?,
      checkbox:
          checkbox == null ? null : QrdxAgeGateCheckbox.fromJson(checkbox),
      continueLabel: json['continueLabel'] as String?,
      leave: leave == null ? null : QrdxAgeGateLeave.fromJson(leave),
    );
  }

  /// Plain text (line breaks kept), up to 600 characters.
  final String message;

  /// Up to 80 characters, or null for "Before you continue".
  final String? title;

  /// A box the visitor must tick, or null for none.
  final QrdxAgeGateCheckbox? checkbox;

  /// Up to 30 characters, or null for "Continue".
  final String? continueLabel;

  /// A second button that sends the visitor elsewhere, or null for none.
  final QrdxAgeGateLeave? leave;

  /// The JSON the API takes.
  Map<String, Object?> toJson() => {
        'title': title,
        'message': message,
        'checkbox': checkbox?.toJson(),
        'continueLabel': continueLabel,
        'leave': leave?.toJson(),
      };

  @override
  bool operator ==(Object other) =>
      other is QrdxAgeGateNotice &&
      other.message == message &&
      other.title == title &&
      other.checkbox == checkbox &&
      other.continueLabel == continueLabel &&
      other.leave == leave;

  @override
  int get hashCode =>
      Object.hash(message, title, checkbox, continueLabel, leave);

  @override
  String toString() => 'QrdxAgeGateNotice(${jsonEncode(toJson())})';
}

/// A box the visitor must tick before continuing.
class QrdxAgeGateCheckbox {
  /// A checkbox; a null [label] shows "I agree".
  const QrdxAgeGateCheckbox({this.label});

  /// A checkbox from the API's JSON.
  factory QrdxAgeGateCheckbox.fromJson(Map<String, Object?> json) =>
      QrdxAgeGateCheckbox(label: json['label'] as String?);

  /// Up to 120 characters, or null for "I agree".
  final String? label;

  /// The JSON the API takes.
  Map<String, Object?> toJson() => {'label': label};

  @override
  bool operator ==(Object other) =>
      other is QrdxAgeGateCheckbox && other.label == label;

  @override
  int get hashCode => label.hashCode;

  @override
  String toString() => 'QrdxAgeGateCheckbox(${jsonEncode(toJson())})';
}

/// A notice's second button, which sends the visitor to [url].
class QrdxAgeGateLeave {
  /// A leave button; a null [label] shows "Leave".
  const QrdxAgeGateLeave({required this.url, this.label});

  /// A leave button from the API's JSON.
  factory QrdxAgeGateLeave.fromJson(Map<String, Object?> json) =>
      QrdxAgeGateLeave(
        url: json['url']! as String,
        label: json['label'] as String?,
      );

  /// Where the button goes (https).
  final String url;

  /// Up to 30 characters, or null for "Leave".
  final String? label;

  /// The JSON the API takes.
  Map<String, Object?> toJson() => {'label': label, 'url': url};

  @override
  bool operator ==(Object other) =>
      other is QrdxAgeGateLeave && other.url == url && other.label == label;

  @override
  int get hashCode => Object.hash(url, label);

  @override
  String toString() => 'QrdxAgeGateLeave(${jsonEncode(toJson())})';
}

/// The card chat and social apps show when a code's short link is shared
/// (the API's `linkPreview`), served to their link-preview bots only: people
/// still go straight to the destination. A null field is left off the card.
///
/// Send one with [QrdxCodeInput.linkPreview], or in [QrdxClient.updateCode]
/// as `{'linkPreview': preview.toJson()}` (`{'linkPreview': null}` removes it).
class QrdxLinkPreview {
  /// A link preview.
  const QrdxLinkPreview({this.title, this.description, this.image});

  /// A link preview from the API's JSON.
  factory QrdxLinkPreview.fromJson(Map<String, Object?> json) =>
      QrdxLinkPreview(
        title: json['title'] as String?,
        description: json['description'] as String?,
        image: json['image'] as String?,
      );

  /// The card's title, up to 70 characters.
  final String? title;

  /// The card's description, up to 200 characters.
  final String? description;

  /// A full https:// link to a public image; 1200×630 JPEG or PNG works best.
  final String? image;

  /// The JSON the API takes.
  Map<String, Object?> toJson() => {
        'title': title,
        'description': description,
        'image': image,
      };

  @override
  bool operator ==(Object other) =>
      other is QrdxLinkPreview &&
      other.title == title &&
      other.description == description &&
      other.image == image;

  @override
  int get hashCode => Object.hash(title, description, image);

  @override
  String toString() => 'QrdxLinkPreview(${jsonEncode(toJson())})';
}

/// A new dynamic code for [QrdxClient.createCode].
class QrdxCodeInput {
  /// A code that sends scans to `destinationUrl`.
  const QrdxCodeInput({
    required this.destinationUrl,
    this.title,
    this.style,
    this.domainId,
    this.slug,
    this.linkPreview,
    this.ageGate,
  });

  /// A full http(s) URL, up to 2,048 characters.
  final String destinationUrl;

  /// Name shown in the dashboard, up to 100 characters.
  final String? title;

  /// The design, as design JSON (the API's `Style`).
  final Map<String, Object?>? style;

  /// A verified custom domain's id.
  final String? domainId;

  /// A custom back-half (Pro and Business).
  final String? slug;

  /// The card chat and social apps show when the short link is shared.
  final QrdxLinkPreview? linkPreview;

  /// A screen before the code opens: an age question, a notice, or both
  /// (Pro and Business).
  final QrdxAgeGate? ageGate;

  /// The request body.
  Map<String, Object?> toJson() => {
        'destinationUrl': destinationUrl,
        if (title != null) 'title': title,
        if (style != null) 'style': style,
        if (domainId != null) 'domainId': domainId,
        if (slug != null) 'slug': slug,
        if (linkPreview != null) 'linkPreview': linkPreview!.toJson(),
        if (ageGate != null) 'ageGate': ageGate!.toJson(),
      };
}

/// The result of a delete.
class QrdxDeleted extends QrdxModel {
  /// A delete result from its JSON.
  QrdxDeleted(super.json);

  /// The deleted resource's id.
  String get id => _string('id');

  /// True once deleted.
  bool get deleted => _bool('deleted');

  /// For barcodes: moved to the trash rather than deleted for good.
  bool? get trashed => json['trashed'] as bool?;
}

/// A code's scan analytics (the API's `ScanAnalytics`).
class QrdxScanAnalytics extends QrdxModel {
  /// Analytics from their JSON.
  QrdxScanAnalytics(super.json);

  /// The code.
  String get codeId => _string('codeId');

  /// The range used, such as `30d`.
  String get range => _string('range');

  /// How far back the plan's analytics reach, or null for all of it.
  int? get retentionDays => (json['retentionDays'] as num?)?.toInt();

  /// Start of the range.
  DateTime get from => _date('from')!;

  /// Days the range covers.
  int get days => _int('days');

  /// Scans in the range.
  int get total => _int('total');

  /// Unique visitors in the range.
  int get unique => _int('unique');

  /// What one `series` entry counts: `day`, `week` or `month`.
  String get interval => _string('interval');

  /// Scans per interval, oldest first.
  List<Map<String, Object?>> get series => _list('series');

  /// Top countries.
  List<Map<String, Object?>> get countries => _list('countries');

  /// Top cities.
  List<Map<String, Object?>> get cities => _list('cities');

  /// Scans by device type.
  List<Map<String, Object?>> get devices => _list('devices');

  /// Scans by operating system.
  List<Map<String, Object?>> get os => _list('os');

  /// Scans by browser.
  List<Map<String, Object?>> get browsers => _list('browsers');

  /// Scans by referrer.
  List<Map<String, Object?>> get referrers => _list('referrers');

  /// Scans by source (`qr` and `nfc`).
  Map<String, Object?> get sources =>
      (json['sources'] as Map).cast<String, Object?>();

  /// Individual scans, newest first (only when asked with `limit`).
  List<Map<String, Object?>> get events => _list('events');

  /// Pass as `before` for the next page of [events]; null on the last.
  String? get nextBefore => _stringOrNull('nextBefore');

  List<Map<String, Object?>> _list(String key) => [
        for (final item in (json[key] as List?) ?? const [])
          (item as Map).cast<String, Object?>(),
      ];
}

/// The workspace's live codes that won't work for someone scanning them
/// ([QrdxClient.getCodeHealth], `GET /health`): what the dashboard's Health
/// page shows.
class QrdxHealthReport extends QrdxModel {
  /// A report from its JSON.
  QrdxHealthReport(super.json);

  /// When the report was made.
  DateTime get generatedAt => _date('generatedAt')!;

  /// The workspace's codes and issues, counted.
  QrdxHealthSummary get summary =>
      QrdxHealthSummary((json['summary']! as Map).cast<String, Object?>());

  /// Issues matching `type` and `severity`, before `limit`.
  int get total => _int('total');

  /// The issues, the worst first, then the most scanned in 30 days.
  List<QrdxHealthIssue> get issues => [
        for (final item in json['issues']! as List)
          QrdxHealthIssue((item as Map).cast<String, Object?>()),
      ];

  /// Codes paused by their owner: listed, never counted as issues.
  List<QrdxPausedCode> get paused => [
        for (final item in json['paused']! as List)
          QrdxPausedCode((item as Map).cast<String, Object?>()),
      ];

  /// The workspace's Health page.
  String get url => _string('url');
}

/// The counts at the top of a [QrdxHealthReport].
class QrdxHealthSummary extends QrdxModel {
  /// A summary from its JSON.
  QrdxHealthSummary(super.json);

  /// Live codes, paused ones left out.
  int get codes => _int('codes');

  /// Of those, codes without any issue.
  int get healthy => _int('healthy');

  /// [healthy] / [codes], 1 when there are none.
  double get healthyShare => (json['healthyShare']! as num).toDouble();

  /// Issues by severity (`critical`, `warning`, `review`), before any filter.
  Map<String, int> get issues => {
        for (final entry in (json['issues']! as Map).entries)
          entry.key as String: (entry.value as num).toInt(),
      };

  /// Codes paused by their owner.
  int get paused => _int('paused');

  /// How far QRdx's destination checks have got: `available` (false on a
  /// server whose database doesn't have them yet), `checked`, `unchecked`
  /// and `lastCheckedAt`.
  Map<String, Object?> get destinations =>
      (json['destinations']! as Map).cast<String, Object?>();
}

/// One reason a code won't work for someone scanning it.
class QrdxHealthIssue extends QrdxModel {
  /// An issue from its JSON.
  QrdxHealthIssue(super.json);

  /// The code's id.
  String get codeId => _string('codeId');

  /// The code's title, or null.
  String? get title => _stringOrNull('title');

  /// The link the printed code holds.
  String get shortLink => _string('shortLink');

  /// What the issue is about: `destination`, `domain`, `page`, `schedule`,
  /// `scan-limit` or `traffic` (scans that suddenly stopped).
  String get type => _string('type');

  /// The exact reason, such as `not-found`, `dns`, `expired` or
  /// `scans-stopped`; [message] says it in a sentence.
  String get reason => _string('reason');

  /// `critical` (scanners get an error or the fallback now), `warning` (will
  /// break soon, or may be broken) or `review` (worth a look).
  String get severity => _string('severity');

  /// The reason in one English sentence.
  String get message => _string('message');

  /// The facts behind the reason (`status`, `host`, `domain`, `checkedAt`,
  /// `failures`, `at`, `used`, `limit`, `before`); which ones depends on it.
  Map<String, Object?> get detail =>
      (json['detail']! as Map).cast<String, Object?>();

  /// Scans in the last 30 days, or null while the code is frozen over Free's
  /// limit (its scans are recorded, seeing them needs an upgrade).
  int? get scans30d => (json['scans30d'] as num?)?.toInt();

  /// Where it's fixed in the QRdx dashboard: `action`, `label` (the button's
  /// words) and `url`.
  Map<String, Object?> get fix => (json['fix']! as Map).cast<String, Object?>();

  /// The dashboard link that fixes it.
  String get fixUrl => fix['url']! as String;
}

/// A code its owner paused, in [QrdxHealthReport.paused].
class QrdxPausedCode extends QrdxModel {
  /// A paused code from its JSON.
  QrdxPausedCode(super.json);

  /// The code's id.
  String get codeId => _string('codeId');

  /// The code's title, or null.
  String? get title => _stringOrNull('title');

  /// The link the printed code holds.
  String get shortLink => _string('shortLink');

  /// Scans in the last 30 days, or null while the code is frozen.
  int? get scans30d => (json['scans30d'] as num?)?.toInt();
}

/// An old link that keeps working for a code on a custom domain.
class QrdxPathAlias extends QrdxModel {
  /// A path alias from its JSON.
  QrdxPathAlias(super.json);

  /// Path alias id.
  String get id => _string('id');

  /// The old path, such as `/r/abc`.
  String get path => _string('path');

  /// The old link: the code's custom domain and the path.
  String get url => _string('url');

  /// When it was added.
  DateTime get createdAt => _date('createdAt')!;
}

/// A conversion reported with [QrdxClient.createConversion].
class QrdxConversion extends QrdxModel {
  /// A conversion from its JSON.
  QrdxConversion(super.json);

  /// Conversion id.
  String get id => _string('id');

  /// The code it's attributed to.
  String get codeId => _string('codeId');

  /// The scan it's attributed to, or null.
  String? get scanId => _stringOrNull('scanId');

  /// True when the same conversion id was reported before.
  bool get duplicate => _bool('duplicate');
}

/// A webhook subscription.
class QrdxHook extends QrdxModel {
  /// A hook from its JSON.
  QrdxHook(super.json);

  /// Hook id.
  String get id => _string('id');

  /// Where events are posted (only the origin without `codes:write`).
  String get targetUrl => _string('target_url');

  /// The events it receives.
  List<String> get events => [
        for (final e in (json['events'] as List?) ?? const []) e as String,
      ];

  /// The event, when it has exactly one.
  String? get event => _stringOrNull('event');

  /// Whether deliveries are on.
  bool get active => _bool('active');

  /// Created.
  DateTime get createdAt => _date('created_at')!;

  /// The signing secret, only in the response that creates the hook.
  String? get secret => _stringOrNull('secret');
}

/// A webhook event envelope.
class QrdxWebhookEvent extends QrdxModel {
  /// An event from its JSON.
  QrdxWebhookEvent(super.json);

  /// Unique per event.
  String get id => _string('id');

  /// The event type, such as `scan.created`.
  String get type => _string('type');

  /// When the event happened.
  DateTime get createdAt => _date('created_at')!;

  /// The event's payload.
  Map<String, Object?> get data =>
      (json['data'] as Map).cast<String, Object?>();
}

/// The user an API key or token acts as.
class QrdxProfile extends QrdxModel {
  /// A profile from its JSON.
  QrdxProfile(super.json);

  /// User id.
  String get id => _string('id');

  /// Display name.
  String get name => _string('name');

  /// Email address.
  String get email => _string('email');

  /// Avatar URL, or null.
  String? get image => _stringOrNull('image');
}

/// A saved theme.
class QrdxTheme extends QrdxModel {
  /// A theme from its JSON.
  QrdxTheme(super.json);

  /// Theme id.
  String get id => _string('id');

  /// Theme name.
  String get name => _string('name');

  /// The design, as the API's `Style` JSON.
  Map<String, Object?> get style =>
      (json['style'] as Map).cast<String, Object?>();

  /// Created.
  DateTime get createdAt => _date('createdAt')!;

  /// Last changed.
  DateTime get updatedAt => _date('updatedAt')!;
}

/// The workspace Brand Kit (`GET /brand-kit`).
class QrdxBrandKit extends QrdxModel {
  /// A Brand Kit from its JSON.
  QrdxBrandKit(super.json);

  /// Approved colors.
  Map<String, Object?> get colors =>
      (json['colors'] as Map).cast<String, Object?>();

  /// The logo library.
  List<Map<String, Object?>> get logos => [
        for (final item in json['logos']! as List)
          (item as Map).cast<String, Object?>(),
      ];

  /// Approved fonts.
  List<String> get fonts =>
      [for (final item in json['fonts']! as List) item as String];

  /// Approved frames.
  List<String> get frames =>
      [for (final item in json['frames']! as List) item as String];

  /// The default CTA frame, if any.
  String? get defaultFrame => _stringOrNull('defaultFrame');

  /// Whether non-admins are locked to the kit.
  bool get lockDesign => _bool('lockDesign');

  /// Whether this credential's role is locked.
  bool get locked => _bool('locked');

  /// The minimum scan score, if one is set.
  int? get minScanScore =>
      json['minScanScore'] == null ? null : _int('minScanScore');

  /// `block` or `warn`.
  String get scanScoreMode => _string('scanScoreMode');
}

/// A saved barcode.
class QrdxBarcode extends QrdxModel {
  /// A barcode from its JSON.
  QrdxBarcode(super.json);

  /// Barcode id.
  String get id => _string('id');

  /// Name shown in the dashboard.
  String? get title => _stringOrNull('title');

  /// The symbology, such as `ean13`.
  String get format => _string('format');

  /// The symbology's name, such as `EAN-13`.
  String get formatLabel => _string('formatLabel');

  /// The value drawn, check digit included.
  String get value => _string('value');

  /// Colours, bar height, quiet zone, scale and rotation.
  Map<String, Object?> get options =>
      (json['options'] as Map).cast<String, Object?>();

  /// The folder it's in, or null.
  String? get folderId => _stringOrNull('folderId');

  /// The same barcode from the public image API.
  String get imageUrl => _string('imageUrl');

  /// Created.
  DateTime get createdAt => _date('createdAt')!;

  /// Last changed.
  DateTime get updatedAt => _date('updatedAt')!;

  /// When it went to the trash, or null.
  DateTime? get deletedAt => _date('deletedAt');

  /// The workspace that owns it.
  String? get organizationId => _stringOrNull('organizationId');
}

/// A community frame, theme, collection, page template or kit.
class QrdxCommunityItem extends QrdxModel {
  /// An item from its JSON.
  QrdxCommunityItem(super.json);

  /// Type and slug, such as `frame:wifi-card`.
  String get id => _string('id');

  /// `frame`, `theme`, `collection`, `page-template` or `kit`.
  String get type => _string('type');

  /// Up to 60 characters.
  String get name => _string('name');

  /// Up to 160 characters, or null.
  String? get description => _stringOrNull('description');

  /// Made by QRdx.
  bool get official => _bool('official');

  /// Tags.
  List<String> get tags => [
        for (final t in (json['tags'] as List?) ?? const []) t as String,
      ];

  /// Likes.
  int get likes => _int('likes');

  /// Uses.
  int get uses => _int('uses');

  /// Version.
  int get version => _int('version');

  /// Always `CC0-1.0`.
  String get license => _string('license');

  /// The item's page on QRdx.
  String get url => _string('url');

  /// The item's design (detail responses only), as the API's `Style` JSON.
  Map<String, Object?>? get style =>
      (json['style'] as Map?)?.cast<String, Object?>();
}

/// An AI art image from [QrdxClient.createArt].
class QrdxArt extends QrdxModel {
  /// Art from the response's JSON (`data` and `credits`).
  QrdxArt(super.json);

  Map<String, Object?> get _data =>
      (json['data'] as Map).cast<String, Object?>();

  /// The image, a 1024 px PNG, as a `data:image/png;base64,…` URL.
  String get imageUrl => _data['imageUrl'] as String;

  /// The PNG's bytes, decoded from [imageUrl].
  Uint8List get pngBytes =>
      base64Decode(imageUrl.substring(imageUrl.indexOf(',') + 1));

  /// The seed, to send again for a similar image.
  int get seed => (_data['seed'] as num).toInt();

  /// Exactly what the image scans to, checked by QRdx.
  String get text => _data['text'] as String;

  /// The month's allowance after this image, or null.
  Map<String, Object?>? get credits =>
      (json['credits'] as Map?)?.cast<String, Object?>();
}
