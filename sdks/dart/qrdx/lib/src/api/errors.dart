// Errors from the QRdx REST API (https://qrdx.dev/docs/developers/errors):
// every error body is `{ code, message, status }`, plus `data` and `docs`
// on some. Branch on `code`, which never changes.

/// The stable error codes the API returns (the errors page lists when each
/// happens and what to do).
abstract final class QrdxErrorCode {
  /// 400: the body, query or path failed validation.
  static const validationError = 'VALIDATION_ERROR';

  /// 400: the custom back-half breaks a rule.
  static const invalidSlug = 'INVALID_SLUG';

  /// 400: the path can't be a path alias.
  static const invalidPathAlias = 'INVALID_PATH_ALIAS';

  /// 400: more than 1,000 codes in one request.
  static const tooManyCodes = 'TOO_MANY_CODES';

  /// 400: the custom domain isn't verified yet.
  static const domainNotVerified = 'DOMAIN_NOT_VERIFIED';

  /// 400: a conversion without a scan id or code id.
  static const sidRequired = 'SID_REQUIRED';

  /// 400: `text` is too long for AI art.
  static const aiArtTextTooLong = 'AI_ART_TEXT_TOO_LONG';

  /// 401: no credentials.
  static const unauthorized = 'UNAUTHORIZED';

  /// 401: the key or token is unknown, revoked or expired.
  static const invalidToken = 'INVALID_TOKEN';

  /// 402: the feature isn't on the workspace's plan.
  static const planRequired = 'PLAN_REQUIRED';

  /// 402 or 403: a plan or workspace limit is reached.
  static const limitReached = 'LIMIT_REACHED';

  /// 402: the code is frozen over a Free limit.
  static const codeFrozen = 'CODE_FROZEN';

  /// 402 or 429: this month's AI art images are used.
  static const aiArtCreditsExhausted = 'AI_ART_CREDITS_EXHAUSTED';

  /// 403: the key or token lacks the scope this endpoint needs.
  static const insufficientScope = 'INSUFFICIENT_SCOPE';

  /// 403: the caller may not do this.
  static const forbidden = 'FORBIDDEN';

  /// 403: a browser-session hook needs a recent "Confirm it's you".
  static const confirmationRequired = 'CONFIRMATION_REQUIRED';

  /// 403: conversion tracking is off for the code.
  static const conversionsOff = 'CONVERSIONS_OFF';

  /// 404: no such endpoint or resource.
  static const notFound = 'NOT_FOUND';

  /// 404: the scan id is unknown or too old.
  static const invalidSid = 'INVALID_SID';

  /// 409: another code uses that back-half.
  static const slugTaken = 'SLUG_TAKEN';

  /// 409: path aliases need a custom domain.
  static const noCustomDomain = 'NO_CUSTOM_DOMAIN';

  /// 409: another code answers at that path.
  static const pathAliasTaken = 'PATH_ALIAS_TAKEN';

  /// 409: the code has as many path aliases as it can.
  static const pathAliasLimit = 'PATH_ALIAS_LIMIT';

  /// 413: the body is over the endpoint's limit.
  static const payloadTooLarge = 'PAYLOAD_TOO_LARGE';

  /// 413: an AI art image is too large.
  static const aiArtImageTooLarge = 'AI_ART_IMAGE_TOO_LARGE';

  /// 415: a write without `Content-Type: application/json`.
  static const unsupportedMediaType = 'UNSUPPORTED_MEDIA_TYPE';

  /// 422: the destination URL is flagged as unsafe.
  static const unsafeDestination = 'UNSAFE_DESTINATION';

  /// 429: too many requests.
  static const rateLimited = 'RATE_LIMITED';

  /// 429: the daily AI art cap for the key's creator.
  static const aiArtDailyLimit = 'AI_ART_DAILY_LIMIT';

  /// 500: something failed on QRdx's side.
  static const internalError = 'INTERNAL_ERROR';

  /// 502: the image model failed.
  static const aiArtFailed = 'AI_ART_FAILED';

  /// 502: the art couldn't be made to scan.
  static const aiArtUnscannable = 'AI_ART_UNSCANNABLE';

  /// 502: the prompt-writing model failed.
  static const aiArtDescribeFailed = 'AI_ART_DESCRIBE_FAILED';

  /// 503: no free short-link slug in time.
  static const slugUnavailable = 'SLUG_UNAVAILABLE';

  /// 503: the image model is over capacity.
  static const aiArtBusy = 'AI_ART_BUSY';

  /// 503: AI art isn't set up on this deployment.
  static const aiNotConfigured = 'AI_NOT_CONFIGURED';

  /// 503: custom domains aren't set up on this deployment.
  static const unavailable = 'UNAVAILABLE';

  /// 503: path aliases aren't available on this deployment.
  static const pathAliasesUnavailable = 'PATH_ALIASES_UNAVAILABLE';

  /// 504: the image model took too long.
  static const aiArtTimeout = 'AI_ART_TIMEOUT';
}

/// An error response from the QRdx API. The subclass follows the HTTP
/// status; [code] is the stable machine-readable code.
sealed class QrdxApiException implements Exception {
  QrdxApiException._({
    required this.status,
    required this.code,
    required this.message,
    this.data,
    this.docs,
    this.retryAfter,
  });

  /// The exception for a response with `status` and error body `body`.
  factory QrdxApiException.fromResponse(
      int status, Map<String, Object?>? body, Duration? retryAfter) {
    final code = (body?['code'] ?? body?['error'] ?? 'HTTP_$status').toString();
    final message = (body?['message'] ??
            body?['error_description'] ??
            'The QRdx API answered $status')
        .toString();
    final data = body?['data'];
    final docs = body?['docs'] as String?;
    switch (status) {
      case 400:
        return QrdxValidationException._(status, code, message, data, docs);
      case 401:
        return QrdxAuthenticationException._(status, code, message, data, docs);
      case 402:
        return QrdxPaymentRequiredException._(
            status, code, message, data, docs);
      case 403:
        return QrdxPermissionException._(status, code, message, data, docs);
      case 404:
        return QrdxNotFoundException._(status, code, message, data, docs);
      case 409:
        return QrdxConflictException._(status, code, message, data, docs);
      case 429:
        return QrdxRateLimitException._(
            status, code, message, data, docs, retryAfter);
      default:
        if (status >= 500) {
          return QrdxServerException._(
              status, code, message, data, docs, retryAfter);
        }
        return QrdxRequestException._(status, code, message, data, docs);
    }
  }

  /// The HTTP status.
  final int status;

  /// The stable error code, such as `NOT_FOUND` (see [QrdxErrorCode]).
  final String code;

  /// What went wrong and how to fix it, for people.
  final String message;

  /// Extra detail; for `VALIDATION_ERROR`, `{details: [{path, message}]}`.
  final Object? data;

  /// A docs page that explains the fix, when there is one.
  final String? docs;

  /// How long the API asked to wait (`Retry-After`), on 429 and some 5xx.
  final Duration? retryAfter;

  @override
  String toString() => '$runtimeType($status $code): $message';
}

/// 400: the request failed validation.
final class QrdxValidationException extends QrdxApiException {
  QrdxValidationException._(
      int status, String code, String message, Object? data, String? docs)
      : super._(
            status: status,
            code: code,
            message: message,
            data: data,
            docs: docs);

  /// The fields that failed, as `{path or param, message, index?}`.
  List<Map<String, Object?>> get details {
    final d = data;
    if (d is Map && d['details'] is List) {
      return [
        for (final item in d['details'] as List)
          if (item is Map) item.cast<String, Object?>(),
      ];
    }
    return const [];
  }
}

/// 401: missing, unknown, revoked or expired credentials.
final class QrdxAuthenticationException extends QrdxApiException {
  QrdxAuthenticationException._(
      int status, String code, String message, Object? data, String? docs)
      : super._(
            status: status,
            code: code,
            message: message,
            data: data,
            docs: docs);
}

/// 402: the plan doesn't include this, or a plan limit is reached.
final class QrdxPaymentRequiredException extends QrdxApiException {
  QrdxPaymentRequiredException._(
      int status, String code, String message, Object? data, String? docs)
      : super._(
            status: status,
            code: code,
            message: message,
            data: data,
            docs: docs);
}

/// 403: the credentials can't do this.
final class QrdxPermissionException extends QrdxApiException {
  QrdxPermissionException._(
      int status, String code, String message, Object? data, String? docs)
      : super._(
            status: status,
            code: code,
            message: message,
            data: data,
            docs: docs);
}

/// 404: no such resource in the workspace.
final class QrdxNotFoundException extends QrdxApiException {
  QrdxNotFoundException._(
      int status, String code, String message, Object? data, String? docs)
      : super._(
            status: status,
            code: code,
            message: message,
            data: data,
            docs: docs);
}

/// 409: the request conflicts with another resource.
final class QrdxConflictException extends QrdxApiException {
  QrdxConflictException._(
      int status, String code, String message, Object? data, String? docs)
      : super._(
            status: status,
            code: code,
            message: message,
            data: data,
            docs: docs);
}

/// 429: too many requests; wait [retryAfter].
final class QrdxRateLimitException extends QrdxApiException {
  QrdxRateLimitException._(int status, String code, String message,
      Object? data, String? docs, Duration? retryAfter)
      : super._(
            status: status,
            code: code,
            message: message,
            data: data,
            docs: docs,
            retryAfter: retryAfter);
}

/// 5xx: something failed on QRdx's side, or the service is busy.
final class QrdxServerException extends QrdxApiException {
  QrdxServerException._(int status, String code, String message, Object? data,
      String? docs, Duration? retryAfter)
      : super._(
            status: status,
            code: code,
            message: message,
            data: data,
            docs: docs,
            retryAfter: retryAfter);
}

/// Any other 4xx (413, 415, 422 and statuses the API may add).
final class QrdxRequestException extends QrdxApiException {
  QrdxRequestException._(
      int status, String code, String message, Object? data, String? docs)
      : super._(
            status: status,
            code: code,
            message: message,
            data: data,
            docs: docs);
}
