// Where every codeword of a QR symbol sits (the engine's codeword-map.ts):
// qrcodegen splits the data into Reed–Solomon blocks, interleaves them and
// draws the result in a two-column zigzag from the bottom right, skipping
// function patterns. A logo over the code costs one error in every
// codeword it touches, and each block repairs only so many; this maps each
// module back to its (block, codeword) so the logo budget can count that.

import 'qrcodegen.dart';

/// The (block, codeword) every module of one version and level carries.
class CodewordMap {
  CodewordMap._({
    required this.version,
    required this.size,
    required this.blocks,
    required this.correctable,
    required this.block,
    required this.codeword,
  });

  /// 1 to 40.
  final int version;

  /// Modules per side.
  final int size;

  /// Reed–Solomon blocks.
  final int blocks;

  /// Wrong codewords each block can repair (ISO/IEC 18004 Table 9).
  final int correctable;

  /// Per module (`y * size + x`): its codeword's block, -1 if none.
  final List<int> block;

  /// Per module: its codeword's index in that block, -1 if none.
  final List<int> codeword;
}

// Codewords versions 1–3 keep for misdecode protection ("p" in Table 9).
const Map<String, int> _misdecodeProtection = {
  '1L': 3,
  '1M': 2,
  '1Q': 1,
  '1H': 1,
  '2L': 2,
  '3L': 1,
};

const List<String> _levelNames = ['L', 'M', 'Q', 'H'];

List<bool> _functionModules(int version) {
  final size = version * 4 + 17;
  final grid = List<bool>.filled(size * size, false);
  void mark(int x, int y) {
    if (x >= 0 && y >= 0 && x < size && y < size) {
      grid[y * size + x] = true;
    }
  }

  for (var i = 0; i < size; i++) {
    mark(6, i);
    mark(i, 6);
  }
  for (final c in [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ]) {
    for (var dy = -4; dy <= 4; dy++) {
      for (var dx = -4; dx <= 4; dx++) {
        mark(c[0] + dx, c[1] + dy);
      }
    }
  }
  final positions = <int>[];
  if (version > 1) {
    final count = version ~/ 7 + 2;
    final step = version == 32
        ? 26
        : ((version * 4 + 4) + (count * 2 - 2) - 1) ~/ (count * 2 - 2) * 2;
    positions.add(6);
    for (var pos = size - 7; positions.length < count; pos -= step) {
      positions.insert(1, pos);
    }
  }
  final last = positions.length - 1;
  for (var i = 0; i < positions.length; i++) {
    for (var j = 0; j < positions.length; j++) {
      if ((i == 0 && j == 0) ||
          (i == 0 && j == last) ||
          (i == last && j == 0)) {
        continue;
      }
      for (var dy = -2; dy <= 2; dy++) {
        for (var dx = -2; dx <= 2; dx++) {
          mark(positions[i] + dx, positions[j] + dy);
        }
      }
    }
  }
  for (var i = 0; i <= 8; i++) {
    mark(8, i);
    mark(i, 8);
  }
  for (var i = 0; i < 8; i++) {
    mark(size - 1 - i, 8);
    mark(8, size - 1 - i);
  }
  if (version >= 7) {
    for (var i = 0; i < 18; i++) {
      final a = size - 11 + i % 3;
      final b = i ~/ 3;
      mark(a, b);
      mark(b, a);
    }
  }
  return grid;
}

CodewordMap _buildMap(int version, Ecc level) {
  final size = version * 4 + 17;
  final ordinal = level.ordinalValue;
  final blocks = QrCode.numErrorCorrectionBlocks[ordinal][version];
  final eccPerBlock = QrCode.eccCodewordsPerBlock[ordinal][version];
  final rawCodewords = QrCode.getNumRawDataModules(version) ~/ 8;
  final shortBlocks = blocks - rawCodewords % blocks;
  final shortLength = rawCodewords ~/ blocks;

  final streamBlock = <int>[];
  final streamCodeword = <int>[];
  final padSlot = shortLength - eccPerBlock;
  for (var i = 0; i <= shortLength; i++) {
    for (var j = 0; j < blocks; j++) {
      if (j < shortBlocks) {
        if (i == padSlot) {
          continue;
        }
        streamBlock.add(j);
        streamCodeword.add(i < padSlot ? i : i - 1);
      } else {
        streamBlock.add(j);
        streamCodeword.add(i);
      }
    }
  }
  if (streamBlock.length != rawCodewords) {
    throw StateError('Codeword map: interleave mismatch at version $version');
  }

  final isFunction = _functionModules(version);
  final block = List<int>.filled(size * size, -1);
  final codeword = List<int>.filled(size * size, -1);
  final totalBits = rawCodewords * 8;
  var index = 0;
  for (var right = size - 1; right >= 1; right -= 2) {
    if (right == 6) {
      right = 5;
    }
    final upward = ((right + 1) & 2) == 0;
    for (var vert = 0; vert < size; vert++) {
      for (var j = 0; j < 2; j++) {
        final x = right - j;
        final y = upward ? size - 1 - vert : vert;
        final m = y * size + x;
        if (!isFunction[m] && index < totalBits) {
          final stream = index >> 3;
          block[m] = streamBlock[stream];
          codeword[m] = streamCodeword[stream];
          index++;
        }
      }
    }
  }
  if (index != totalBits) {
    throw StateError('Codeword map: placement mismatch at version $version');
  }

  final protection =
      _misdecodeProtection['$version${_levelNames[ordinal]}'] ?? 0;
  return CodewordMap._(
    version: version,
    size: size,
    blocks: blocks,
    correctable: (eccPerBlock - protection) ~/ 2,
    block: block,
    codeword: codeword,
  );
}

final Map<String, CodewordMap> _cache = {};

/// The codeword map of a version `version`, level `level` symbol (the mask
/// doesn't move codewords, so one map serves all eight).
CodewordMap getCodewordMap(int version, Ecc level) {
  if (version < 1 || version > 40) {
    throw RangeError('QR version must be 1–40, got $version');
  }
  final key = '$version${level.name}';
  final cached = _cache.remove(key);
  if (cached != null) {
    _cache[key] = cached;
    return cached;
  }
  final map = _buildMap(version, level);
  if (_cache.length >= 8) {
    _cache.remove(_cache.keys.first);
  }
  _cache[key] = map;
  return map;
}

/// Codewords per block with at least one module among `modules`
/// (`y * size + x`).
List<int> damagedCodewords(CodewordMap map, Iterable<int> modules) {
  final counts = List<int>.filled(map.blocks, 0);
  final seen = <int>{};
  for (final m in modules) {
    final b = m >= 0 && m < map.block.length ? map.block[m] : -1;
    if (b < 0) {
      continue;
    }
    final key = b * 4096 + map.codeword[m];
    if (seen.add(key)) {
      counts[b]++;
    }
  }
  return counts;
}
