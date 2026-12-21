// eSIM activation codes, as GSMA SGP.22 (RSP Technical Specification)
// §4.1 defines them (v2.2.2 and v3.1 read the same for these fields):
//
//   AC_Format "$" SM-DP+ Address "$" AC_Token
//     ["$" SM-DP+ OID ["$" Confirmation Code Required Flag [...]]]
//
// AC_Format is "1". The SM-DP+ address is a host name in the QR code
// alphanumeric set (so written in capitals); the AC_Token (Matching ID) may
// be empty and otherwise holds only 0-9, A-Z and "-". A delimiter is written
// only when a later field is. In a QR code the code is prefixed with "LPA:".
// The whole code is at most 255 characters.

import type { EsimContent } from "@/types/qr-content";

export interface EsimIssue {
  field?: string;
  message: string;
}

const issue = (field: string, message: string): EsimIssue => ({
  field,
  message,
});

export const ESIM_PREFIX = "LPA:";
export const ESIM_MAX_LENGTH = 255;

const HOST_LABEL = /^[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?$/i;
const MATCHING_ID = /^[0-9A-Z-]*$/;
const OID = /^[0-2](?:\.(?:0|[1-9]\d*))+$/;

/** True for a host name of at least two labels (smdp.example.com). */
export function isHostName(raw: string): boolean {
  const host = raw.trim().replace(/\.$/, "");
  if (!host || host.length > 253) return false;
  const labels = host.split(".");
  return (
    labels.length >= 2 &&
    labels.every((label) => HOST_LABEL.test(label)) &&
    !/^\d+$/.test(labels.at(-1) as string)
  );
}

export interface EsimParts {
  smdpAddress: string;
  matchingId: string;
  oid?: string;
  confirmationCode: boolean;
  /** Fields after the ones above (SGP.22 v3), kept as written */
  rest: string[];
}

/** The parts of "LPA:1$…" or "1$…"; null when it isn't an activation code. */
export function parseEsimActivationCode(raw: string): EsimParts | null {
  const code = raw.trim().replace(/^LPA:/i, "");
  const fields = code.split("$");
  if (fields.length < 3 || fields[0] !== "1") return null;
  const [, smdpAddress = "", matchingId = "", oid = "", flag = "", ...rest] =
    fields;
  if (flag !== "" && flag !== "1") return null;
  return {
    smdpAddress,
    matchingId,
    oid: oid || undefined,
    confirmationCode: flag === "1",
    rest,
  };
}

function partsIssue(parts: EsimParts, paste: boolean): EsimIssue | null {
  const where = (field: string) => (paste ? "activationCode" : field);
  if (!parts.smdpAddress.trim()) {
    return issue(where("smdpAddress"), "SM-DP+ address is required");
  }
  if (!isHostName(parts.smdpAddress)) {
    return issue(
      where("smdpAddress"),
      "Enter the SM-DP+ address as a host name, like smdp.example.com",
    );
  }
  if (!MATCHING_ID.test(parts.matchingId.trim())) {
    return issue(
      where("matchingId"),
      'Matching IDs use capital letters, digits and "-" only (GSMA SGP.22)',
    );
  }
  if (parts.oid && !OID.test(parts.oid.trim())) {
    return issue(
      where("oid"),
      "An OID is numbers separated by dots, like 1.3.6.1.4.1.31746",
    );
  }
  return null;
}

/** The fields of the form, or the pasted code, as parts. */
function contentParts(content: Partial<EsimContent>): EsimParts | null {
  if (content.activationCode?.trim()) {
    return parseEsimActivationCode(content.activationCode);
  }
  return {
    smdpAddress: content.smdpAddress ?? "",
    matchingId: content.matchingId ?? "",
    oid: content.oid?.trim() || undefined,
    confirmationCode: content.confirmationCode === true,
    rest: [],
  };
}

/** Writes the parts as an activation code, without the "LPA:" prefix. */
export function formatEsimActivationCode(parts: EsimParts): string {
  const fields = [
    "1",
    parts.smdpAddress.trim().replace(/\.$/, "").toUpperCase(),
    parts.matchingId.trim(),
    parts.oid?.trim() ?? "",
    parts.confirmationCode ? "1" : "",
    ...parts.rest,
  ];
  while (fields.length > 3 && fields.at(-1) === "") fields.pop();
  return fields.join("$");
}

export function esimIssue(content: Partial<EsimContent>): EsimIssue | null {
  const paste = Boolean(content.activationCode?.trim());
  const parts = contentParts(content);
  if (!parts) {
    return issue(
      "activationCode",
      "An activation code starts LPA:1$ or 1$, then the SM-DP+ address and the matching ID",
    );
  }
  const found = partsIssue(parts, paste);
  if (found) return found;
  if (formatEsimActivationCode(parts).length > ESIM_MAX_LENGTH) {
    return issue(
      paste ? "activationCode" : "matchingId",
      `An activation code is at most ${ESIM_MAX_LENGTH} characters`,
    );
  }
  return null;
}

/** "LPA:1$SMDP.EXAMPLE.COM$…"; "" while the content has a problem. */
export function encodeEsim(content: EsimContent): string {
  if (esimIssue(content)) return "";
  const parts = contentParts(content) as EsimParts;
  return `${ESIM_PREFIX}${formatEsimActivationCode(parts)}`;
}
