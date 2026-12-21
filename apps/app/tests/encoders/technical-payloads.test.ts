// Device and security payloads, checked against each standard's own
// examples:
// - eSIM: GSMA SGP.22 v2.2.2 §4.1 (and v3.1 §4.1), the Activation Code
//   examples ("1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815…").
// - 2FA: the Key URI format's examples (otpauth://totp/Example:alice@…).
// - Matter: the open-source Matter SDK's example apps on Linux (vendor
//   0xFFF1, product 0x8001, discriminator 3840, passcode 20202021, found on
//   the IP network), which print "MT:-24J0AFN00KA0648G00" and manual code
//   34970112332.
// - Wi-Fi Easy Connect: hostap's dpp_parse_uri/dpp_gen_uri rules, with keys
//   made by node:crypto on every curve DPP lists.
// - Bluetooth: the Broadcast Audio URI 1.0 spec's §4 examples (Hockey,
//   Robin's TV).

import { createECDH, createPublicKey, generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  bluetoothAudioIssue,
  encodeBluetoothAudio,
  parseBluetoothAudio,
} from "@/utils/bluetooth-audio";
import {
  encodeEsim,
  esimIssue,
  parseEsimActivationCode,
} from "@/utils/esim-activation";
import {
  base38Decode,
  base38Encode,
  encodeMatter,
  encodeMatterPayload,
  isValidMatterPasscode,
  matterIssue,
  matterManualCode,
  parseMatterManualCode,
  parseMatterQr,
} from "@/utils/matter-setup";
import {
  base32Encode,
  encodeTotp,
  generateOtpSecret,
  parseOtpauth,
  totpIssue,
} from "@/utils/otpauth";
import { encodeQRContent, validateContent } from "@/utils/qr-content-encoder";
import {
  dppKeyCurve,
  encodeWifiDpp,
  parseDppUri,
  wifiDppIssue,
} from "@/utils/wifi-dpp";

describe("eSIM activation codes (SGP.22 §4.1)", () => {
  const SPEC = [
    "1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815",
    "1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815$$1",
    "1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815$1.3.6.1.4.1.31746$1",
    "1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815$1.3.6.1.4.1.31746",
    "1$SMDP.GSMA.COM$$1.3.6.1.4.1.31746",
  ];

  it.each(SPEC)("rebuilds the spec's example %s from its parts", (code) => {
    const parts = parseEsimActivationCode(code);
    expect(parts).not.toBeNull();
    const content = {
      type: "esim" as const,
      smdpAddress: parts?.smdpAddress.toLowerCase(),
      matchingId: parts?.matchingId,
      oid: parts?.oid,
      confirmationCode: parts?.confirmationCode,
    };
    expect(encodeEsim(content)).toBe(`LPA:${code}`);
    expect(encodeEsim({ type: "esim", activationCode: `LPA:${code}` })).toBe(
      `LPA:${code}`,
    );
  });

  it("keeps the v3 fields of a pasted code", () => {
    const code =
      "1$SMDP.EXAMPLE.NET$KL14XA-8C7RLY$1.3.6.1.4.1.31746$$A14D8-971";
    expect(encodeEsim({ type: "esim", activationCode: code })).toBe(
      `LPA:${code}`,
    );
  });

  it.each([
    [{ smdpAddress: "" }, "smdpAddress"],
    [{ smdpAddress: "localhost" }, "smdpAddress"],
    [{ smdpAddress: "smdp.example.com", matchingId: "abc-1" }, "matchingId"],
    [{ smdpAddress: "smdp.example.com", oid: "1.3.x" }, "oid"],
    [{ activationCode: "2$SMDP.GSMA.COM$X" }, "activationCode"],
    [{ activationCode: "LPA:1$SMDP.GSMA.COM$X$$2" }, "activationCode"],
    [
      { smdpAddress: "smdp.example.com", matchingId: "A".repeat(260) },
      "matchingId",
    ],
  ])("rejects %o on %s", (fields, field) => {
    expect(esimIssue({ type: "esim", ...fields })?.field).toBe(field);
    expect(encodeEsim({ type: "esim", ...fields })).toBe("");
  });
});

describe("2FA key URIs (Key URI format)", () => {
  it("writes the format's first example exactly", () => {
    expect(
      encodeTotp({
        type: "totp",
        issuer: "Example",
        account: "alice@google.com",
        secret: "JBSWY3DPEHPK3PXP",
      }),
    ).toBe(
      "otpauth://totp/Example:alice@google.com?secret=JBSWY3DPEHPK3PXP&issuer=Example",
    );
  });

  it("reads the format's full example and leaves defaults out when writing", () => {
    const uri =
      "otpauth://totp/ACME%20Co:john.doe@email.com?secret=HXDMVJECJJWSRB3HWIZR4IFUGFTMXBOZ&issuer=ACME%20Co&algorithm=SHA1&digits=6&period=30";
    const parsed = parseOtpauth(uri);
    expect(parsed).toMatchObject({
      issuer: "ACME Co",
      account: "john.doe@email.com",
      secret: "HXDMVJECJJWSRB3HWIZR4IFUGFTMXBOZ",
      algorithm: "SHA1",
      digits: "6",
      period: "30",
    });
    expect(encodeTotp(parsed as never)).toBe(
      "otpauth://totp/ACME%20Co:john.doe@email.com?secret=HXDMVJECJJWSRB3HWIZR4IFUGFTMXBOZ&issuer=ACME%20Co",
    );
  });

  it("writes non-default settings and HOTP counters", () => {
    const base = {
      type: "totp" as const,
      account: "ops",
      secret: "jbsw y3dp ehpk 3pxp",
    };
    expect(
      encodeTotp({ ...base, algorithm: "SHA256", digits: "8", period: "60" }),
    ).toBe(
      "otpauth://totp/ops?secret=JBSWY3DPEHPK3PXP&algorithm=SHA256&digits=8&period=60",
    );
    expect(encodeTotp({ ...base, otpType: "hotp", counter: "0" })).toBe(
      "otpauth://hotp/ops?secret=JBSWY3DPEHPK3PXP&counter=0",
    );
  });

  it.each([
    [{ account: "" }, "account"],
    [{ account: "a:b" }, "account"],
    [{ issuer: "A:B" }, "issuer"],
    [{ secret: "JBSWY3DPEHPK3PX1" }, "secret"],
    [{ secret: "JBSWY3DP" }, "secret"],
    [{ digits: "7" }, "digits"],
    [{ algorithm: "MD5" }, "algorithm"],
    [{ period: "0" }, "period"],
    [{ otpType: "hotp" }, "counter"],
  ])("rejects %o on %s", (fields, field) => {
    const content = {
      type: "totp" as const,
      account: "me",
      secret: "JBSWY3DPEHPK3PXP",
      ...fields,
    };
    expect(totpIssue(content)?.field).toBe(field);
  });

  it("makes 160-bit Base32 secrets (RFC 4648 vectors for the encoder)", () => {
    const text = (value: string) => new TextEncoder().encode(value);
    expect(base32Encode(text("foobar"))).toBe("MZXW6YTBOI");
    expect(base32Encode(text("fo"))).toBe("MZXQ");
    const secret = generateOtpSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(generateOtpSecret()).not.toBe(secret);
  });
});

describe("Matter setup codes", () => {
  const sdkDevice = {
    version: 0,
    vendorId: 0xfff1,
    productId: 0x8001,
    flow: 0,
    discovery: 4,
    discriminator: 3840,
    passcode: 20_202_021,
  };

  it("encodes the SDK's example device as its apps print it", () => {
    expect(encodeMatterPayload(sdkDevice)).toBe("MT:-24J0AFN00KA0648G00");
    expect(matterManualCode(sdkDevice)).toBe("34970112332");
    expect(
      encodeMatter({
        type: "matter",
        vendorId: "FFF1",
        productId: "0x8001",
        discriminator: "3840",
        passcode: "2020-2021",
        flow: "0",
        discoveryOnNetwork: true,
      }),
    ).toBe("MT:-24J0AFN00KA0648G00");
  });

  it("decodes it back, and reads the manual code", () => {
    expect(parseMatterQr("MT:-24J0AFN00KA0648G00")).toEqual(sdkDevice);
    expect(parseMatterManualCode("3497-011-2332")).toEqual({
      shortDiscriminator: 15,
      passcode: 20_202_021,
    });
    expect(parseMatterManualCode("34970112333")).toBeNull();
    const custom = { ...sdkDevice, flow: 2 };
    const long = matterManualCode(custom);
    expect(long).toHaveLength(21);
    expect(parseMatterManualCode(long)).toEqual({
      shortDiscriminator: 15,
      passcode: 20_202_021,
      vendorId: 0xfff1,
      productId: 0x8001,
    });
  });

  it("round-trips Base-38 for every length", () => {
    for (const length of [1, 2, 3, 4, 5, 11, 12]) {
      const bytes = Uint8Array.from({ length }, (_, i) => (i * 97 + 255) % 256);
      expect(base38Decode(base38Encode(bytes))).toEqual(bytes);
    }
    expect(base38Decode("ZZZZZ")).toBeNull();
  });

  it("refuses the passcodes the spec lists", () => {
    for (const bad of [
      0, 11_111_111, 99_999_999, 12_345_678, 87_654_321, 100_000_000,
    ]) {
      expect(isValidMatterPasscode(bad)).toBe(false);
    }
    expect(isValidMatterPasscode(20_202_021)).toBe(true);
    const fields = {
      type: "matter" as const,
      vendorId: "FFF1",
      productId: "8000",
      discriminator: "3840",
      discoveryBle: true,
    };
    expect(matterIssue({ ...fields, passcode: "12345678" })?.field).toBe(
      "passcode",
    );
    expect(
      matterIssue({ ...fields, passcode: "20202021", discriminator: "4096" })
        ?.field,
    ).toBe("discriminator");
    expect(
      matterIssue({ ...fields, passcode: "20202021", discoveryBle: false })
        ?.field,
    ).toBe("discoveryBle");
  });

  it("takes a pasted MT: code, but explains a manual code can't become one", () => {
    expect(
      encodeMatter({ type: "matter", setupCode: " mt:-24j0afn00ka0648g00 " }),
    ).toBe("MT:-24J0AFN00KA0648G00");
    expect(
      matterIssue({ type: "matter", setupCode: "34970112332" })?.message,
    ).toMatch(/manual pairing code/);
    expect(matterIssue({ type: "matter", setupCode: "MT:XYZ" })?.field).toBe(
      "setupCode",
    );
  });
});

describe("Wi-Fi Easy Connect (DPP) URIs", () => {
  const keyFor = (curve: string, compressed: boolean) => {
    if (!compressed) {
      return generateKeyPairSync("ec", { namedCurve: curve })
        .publicKey.export({ format: "der", type: "spki" })
        .toString("base64");
    }
    const ecdh = createECDH(curve);
    ecdh.generateKeys();
    const point = ecdh.getPublicKey(undefined, "compressed");
    const full = createPublicKey({
      key: generateKeyPairSync("ec", { namedCurve: curve }).publicKey.export({
        format: "der",
        type: "spki",
      }),
      format: "der",
      type: "spki",
    }).export({ format: "der", type: "spki" });
    // Swap the uncompressed point for the compressed one in a fresh SPKI.
    const algorithm = full.subarray(2, 2 + 2 + (full[3] as number));
    const bitString = Buffer.concat([
      Buffer.from([0x03, point.length + 1, 0]),
      point,
    ]);
    const body = Buffer.concat([algorithm, bitString]);
    const der = Buffer.concat([Buffer.from([0x30, body.length]), body]);
    expect(() =>
      createPublicKey({ key: der, format: "der", type: "spki" }),
    ).not.toThrow();
    return der.toString("base64");
  };

  it.each([
    ["prime256v1", "P-256"],
    ["secp384r1", "P-384"],
    ["secp521r1", "P-521"],
    ["brainpoolP256r1", "brainpoolP256r1"],
    ["brainpoolP384r1", "brainpoolP384r1"],
    ["brainpoolP512r1", "brainpoolP512r1"],
  ])("accepts %s keys, compressed and not", (curve, name) => {
    expect(dppKeyCurve(keyFor(curve, false))).toBe(name);
    // node:crypto won't load the hand-built compressed SPKI for these two.
    if (!["secp521r1", "brainpoolP512r1"].includes(curve))
      expect(dppKeyCurve(keyFor(curve, true))).toBe(name);
  });

  it("refuses keys DPP doesn't use and broken DER", () => {
    const ed = generateKeyPairSync("ed25519").publicKey.export({
      format: "der",
      type: "spki",
    });
    expect(dppKeyCurve(ed.toString("base64"))).toBeNull();
    const k1 = generateKeyPairSync("ec", {
      namedCurve: "secp256k1",
    }).publicKey.export({ format: "der", type: "spki" });
    expect(dppKeyCurve(k1.toString("base64"))).toBeNull();
    expect(dppKeyCurve("MDkwEwYHKoZIzj0CAQ==")).toBeNull();
    expect(dppKeyCurve("not base64!")).toBeNull();
  });

  it("writes fields in hostap's order and reads them back", () => {
    const key = keyFor("prime256v1", true);
    const uri = encodeWifiDpp({
      type: "wifi-dpp",
      publicKey: key,
      mac: "52:54:00:58:28:E5",
      channels: "81/1, 115/36",
      info: "SN=4774LH2b4044",
      version: "2",
    });
    expect(uri).toBe(
      `DPP:C:81/1,115/36;M:5254005828e5;I:SN=4774LH2b4044;V:2;K:${key};;`,
    );
    expect(parseDppUri(uri)).toMatchObject({
      publicKey: key,
      mac: "5254005828e5",
      version: "2",
    });
    expect(encodeWifiDpp({ type: "wifi-dpp", uri })).toBe(uri);
  });

  it.each([
    [{ mac: "52:54:00" }, "mac"],
    [{ channels: "81-1" }, "channels"],
    [{ info: "a;b" }, "info"],
    [{ version: "4" }, "version"],
    [{ host: "printer.local" }, "host"],
    [{ publicKey: "" }, "publicKey"],
  ])("rejects %o on %s", (fields, field) => {
    const content = {
      type: "wifi-dpp" as const,
      publicKey: keyFor("prime256v1", false),
      ...fields,
    };
    expect(wifiDppIssue(content)?.field).toBe(field);
  });
});

describe("Bluetooth Broadcast Audio URIs (BAU 1.0)", () => {
  it("reads the spec's examples", () => {
    expect(
      parseBluetoothAudio(
        "BLUETOOTH:UUID:184F;BN:SG9ja2V5;SQ:1;AT:0;AD:AABBCC001122;AS:1;BI:DE51E9;PI:FFFF;NS:1;BS:1;;",
      ),
    ).toMatchObject({
      broadcastName: "Hockey",
      encrypted: false,
      address: "AABBCC001122",
      addressType: "0",
      broadcastId: "DE51E9",
      standardQuality: true,
    });
    expect(
      parseBluetoothAudio(
        "BLUETOOTH:UUID:184F;BN:Um9iaW7igJlzIFRW;AT:0;AD:AABBCC012345; BC:RmlsbUZsaWNzQTE=;SM:BARkZXUCBgE=;;",
      ),
    ).toMatchObject({
      broadcastName: "Robin’s TV",
      encrypted: true,
      broadcastCode: "FilmFlicsA1",
    });
  });

  it("writes the spec's elements in Table 3.1 order", () => {
    expect(
      encodeBluetoothAudio({
        type: "bluetooth-audio",
        broadcastName: "Robin’s TV",
        address: "aa:bb:cc:01:23:45",
        addressType: "0",
        broadcastCode: "FilmFlicsA1",
      }),
    ).toBe(
      "BLUETOOTH:UUID:184F;BN:Um9iaW7igJlzIFRW;AT:0;AD:AABBCC012345;BC:RmlsbUZsaWNzQTE=;;",
    );
    expect(
      encodeBluetoothAudio({
        type: "bluetooth-audio",
        broadcastName: "Hockey",
        address: "AABBCC001122",
        addressType: "0",
        broadcastId: "de51e9",
        standardQuality: true,
      }),
    ).toBe(
      "BLUETOOTH:UUID:184F;BN:SG9ja2V5;AT:0;AD:AABBCC001122;BI:DE51E9;SQ:1;;",
    );
  });

  it.each([
    [{ broadcastName: "TV" }, "broadcastName"],
    [{ broadcastName: "x".repeat(33) }, "broadcastName"],
    [{ broadcastCode: "abc" }, "broadcastCode"],
    [{ broadcastCode: "x".repeat(17) }, "broadcastCode"],
    [{ address: "AABBCC" }, "address"],
    [{ address: "AABBCC001122" }, "addressType"],
    [{ broadcastId: "1234567" }, "broadcastId"],
  ])("rejects %o on %s", (fields, field) => {
    const content = {
      type: "bluetooth-audio" as const,
      broadcastName: "Hall 2",
      ...fields,
    };
    expect(bluetoothAudioIssue(content)?.field).toBe(field);
  });
});

describe("the content encoder knows the new types", () => {
  it.each([
    [
      {
        type: "esim",
        smdpAddress: "smdp.gsma.com",
        matchingId: "04386-AGYFT-A74Y8-3F815",
      },
      "LPA:1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815",
    ],
    [
      {
        type: "totp",
        issuer: "Example",
        account: "alice@google.com",
        secret: "JBSWY3DPEHPK3PXP",
      },
      "otpauth://totp/Example:alice@google.com?secret=JBSWY3DPEHPK3PXP&issuer=Example",
    ],
    [
      { type: "matter", setupCode: "MT:-24J0AFN00KA0648G00" },
      "MT:-24J0AFN00KA0648G00",
    ],
    [
      { type: "bluetooth-audio", broadcastName: "Hockey" },
      "BLUETOOTH:UUID:184F;BN:SG9ja2V5;;",
    ],
  ] as const)("%o", (content, payload) => {
    expect(encodeQRContent(content as never)).toBe(payload);
    expect(validateContent(content as never).valid).toBe(true);
  });
});
