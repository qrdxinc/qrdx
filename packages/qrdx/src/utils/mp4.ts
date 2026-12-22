/** biome-ignore-all lint/style/noMagicNumbers: ISO BMFF box sizes */
/** biome-ignore-all lint/suspicious/noBitwiseOperators: box flags */
// A minimal MP4 writer for H.264 samples from WebCodecs (`avc` format:
// length-prefixed NAL units, plus the decoder description for `avcC`).

export interface Mp4Sample {
  data: Uint8Array;
  duration: number;
  key: boolean;
}

const u32 = (value: number): Uint8Array => {
  const out = new Uint8Array(4);
  new DataView(out.buffer).setUint32(0, value);
  return out;
};

const concat = (parts: readonly Uint8Array[]): Uint8Array => {
  let total = 0;
  for (const part of parts) {
    total += part.length;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
};

const box = (type: string, payload: Uint8Array): Uint8Array => {
  const out = new Uint8Array(8 + payload.length);
  new DataView(out.buffer).setUint32(0, out.length);
  for (let index = 0; index < 4; index++) {
    out[4 + index] = type.charCodeAt(index);
  }
  out.set(payload, 8);
  return out;
};

const fullBox = (
  type: string,
  version: number,
  flags: number,
  payload: Uint8Array
): Uint8Array => {
  const head = new Uint8Array(4);
  head[0] = version;
  head[1] = (flags >> 16) & 255;
  head[2] = (flags >> 8) & 255;
  head[3] = flags & 255;
  return box(type, concat([head, payload]));
};

/**
 * Mux AVC samples into an MP4. `description` is the `avcC` payload from
 * VideoDecoderConfig. Throws when there are no samples or no description.
 */
export function muxAvcMp4(
  samples: readonly Mp4Sample[],
  description: Uint8Array,
  width: number,
  height: number,
  timescale: number
): Uint8Array {
  if (samples.length < 1) {
    throw new RangeError("An MP4 needs at least one sample");
  }
  if (description.length < 7) {
    throw new RangeError("AVC decoder description is missing");
  }
  if (!(width > 0 && height > 0 && timescale > 0)) {
    throw new RangeError("MP4 width, height and timescale must be positive");
  }

  let duration = 0;
  let mdatSize = 0;
  for (const sample of samples) {
    duration += sample.duration;
    mdatSize += sample.data.length;
  }

  const ftyp = box(
    "ftyp",
    concat([
      Uint8Array.of(0x69, 0x73, 0x6f, 0x6d),
      u32(0x2_00),
      Uint8Array.of(
        0x69,
        0x73,
        0x6f,
        0x6d,
        0x69,
        0x73,
        0x6f,
        0x32,
        0x61,
        0x76,
        0x63,
        0x31,
        0x6d,
        0x70,
        0x34,
        0x31
      ),
    ])
  );

  const mvhdPayload = new Uint8Array(96);
  const mvhd = new DataView(mvhdPayload.buffer);
  mvhd.setUint32(8, timescale);
  mvhd.setUint32(12, duration);
  mvhd.setUint32(16, 0x00_01_00_00);
  mvhd.setUint16(20, 0x01_00);
  mvhd.setUint32(32, 0x00_01_00_00);
  mvhd.setUint32(48, 0x00_01_00_00);
  mvhd.setUint32(64, 0x40_00_00_00);
  mvhd.setUint32(92, 2);

  const tkhdPayload = new Uint8Array(80);
  const tkhd = new DataView(tkhdPayload.buffer);
  tkhd.setUint32(8, 1);
  tkhd.setUint32(16, duration);
  tkhd.setUint32(36, 0x00_01_00_00);
  tkhd.setUint32(52, 0x00_01_00_00);
  tkhd.setUint32(68, 0x40_00_00_00);
  tkhd.setUint32(72, width << 16);
  tkhd.setUint32(76, height << 16);

  const mdhdPayload = new Uint8Array(20);
  const mdhd = new DataView(mdhdPayload.buffer);
  mdhd.setUint32(8, timescale);
  mdhd.setUint32(12, duration);
  mdhd.setUint16(16, 0x55_c4);

  const hdlrPayload = concat([
    u32(0),
    Uint8Array.of(0x76, 0x69, 0x64, 0x65),
    new Uint8Array(12),
    Uint8Array.of(
      0x56,
      0x69,
      0x64,
      0x65,
      0x6f,
      0x48,
      0x61,
      0x6e,
      0x64,
      0x6c,
      0x65,
      0x72,
      0
    ),
  ]);

  const vmhd = fullBox("vmhd", 0, 1, new Uint8Array(8));
  const dinf = box(
    "dinf",
    fullBox(
      "dref",
      0,
      0,
      concat([u32(1), fullBox("url ", 0, 1, new Uint8Array(0))])
    )
  );

  const avc1Body = new Uint8Array(78);
  const avc1 = new DataView(avc1Body.buffer);
  avc1.setUint16(6, 1);
  avc1.setUint16(24, width);
  avc1.setUint16(26, height);
  avc1.setUint32(28, 0x00_48_00_00);
  avc1.setUint32(32, 0x00_48_00_00);
  avc1.setUint16(40, 1);
  avc1.setUint16(74, 24);
  avc1Body[75] = 0xff;
  avc1Body[76] = 0xff;
  const stsd = fullBox(
    "stsd",
    0,
    0,
    concat([u32(1), box("avc1", concat([avc1Body, box("avcC", description)]))])
  );

  const sttsPayload = concat([
    u32(1),
    u32(samples.length),
    u32(samples[0]?.duration ?? 1),
  ]);
  const stscPayload = concat([u32(1), u32(1), u32(1), u32(1)]);
  const stszParts: Uint8Array[] = [u32(0), u32(samples.length)];
  for (const sample of samples) {
    stszParts.push(u32(sample.data.length));
  }
  const stcoPayload = concat([u32(1), u32(0)]); // patched after sizes known

  const stbl = box(
    "stbl",
    concat([
      stsd,
      fullBox("stts", 0, 0, sttsPayload),
      fullBox("stsc", 0, 0, stscPayload),
      fullBox("stsz", 0, 0, concat(stszParts)),
      fullBox("stco", 0, 0, stcoPayload),
    ])
  );
  const minf = box("minf", concat([vmhd, dinf, stbl]));
  const mdia = box(
    "mdia",
    concat([
      fullBox("mdhd", 0, 0, mdhdPayload),
      fullBox("hdlr", 0, 0, hdlrPayload),
      minf,
    ])
  );
  const trak = box("trak", concat([fullBox("tkhd", 0, 3, tkhdPayload), mdia]));
  const moov = box("moov", concat([fullBox("mvhd", 0, 0, mvhdPayload), trak]));

  const mdatPayload = new Uint8Array(mdatSize);
  let mdatAt = 0;
  for (const sample of samples) {
    mdatPayload.set(sample.data, mdatAt);
    mdatAt += sample.data.length;
  }
  const mdat = box("mdat", mdatPayload);

  const file = concat([ftyp, moov, mdat]);
  // stco offset: find the single chunk offset (last 4 bytes of stco) and
  // point it at the first byte of mdat payload.
  const mdatPayloadOffset = ftyp.length + moov.length + 8;
  for (let index = 0; index < file.length - 8; index++) {
    if (
      file[index] === 0x73 &&
      file[index + 1] === 0x74 &&
      file[index + 2] === 0x63 &&
      file[index + 3] === 0x6f
    ) {
      new DataView(file.buffer).setUint32(index + 12, mdatPayloadOffset);
      break;
    }
  }
  return file;
}

/** True when `bytes` starts with an MP4 `ftyp` box. */
export function isMP4File(bytes: Uint8Array): boolean {
  if (bytes.length < 12) {
    return false;
  }
  return (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  );
}
