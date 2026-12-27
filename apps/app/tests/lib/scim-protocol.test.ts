import { describe, expect, it } from "vitest";
import {
  eventForTrigger,
  isAutomationTrigger,
} from "@/app/api/v1/hooks/_lib/triggers";
import {
  parseScimFilter,
  patchActive,
  userResource,
} from "@/lib/scim/protocol";

describe("SCIM filter and patch", () => {
  it("parses the equality filters identity providers send", () => {
    expect(parseScimFilter('userName eq "ada@example.com"')).toEqual({
      attribute: "userName",
      value: "ada@example.com",
    });
    expect(parseScimFilter('displayName eq "Engineering"')).toEqual({
      attribute: "displayName",
      value: "Engineering",
    });
    expect(parseScimFilter('userName co "ada"')).toBeNull();
  });

  it("reads active from a PATCH replace", () => {
    expect(
      patchActive({
        Operations: [{ op: "replace", path: "active", value: false }],
      }),
    ).toBe(false);
    expect(
      patchActive({
        Operations: [{ op: "Replace", value: { active: "False" } }],
      }),
    ).toBe(false);
  });

  it("serializes a User resource", () => {
    const resource = userResource(
      {
        id: "u1",
        userName: "ada@example.com",
        displayName: "Ada",
        externalId: "okta-1",
        active: true,
        createdAt: new Date("2026-12-01T00:00:00.000Z"),
        updatedAt: new Date("2026-12-02T00:00:00.000Z"),
      },
      "https://qrdx.dev/api/scim/v2",
    );
    expect(resource.userName).toBe("ada@example.com");
    expect(resource.active).toBe(true);
  });
});

describe("Zapier and Make trigger names", () => {
  it("maps named triggers to webhook events", () => {
    expect(isAutomationTrigger("new_scan")).toBe(true);
    expect(eventForTrigger("new_scan")).toBe("scan.created");
    expect(eventForTrigger("new_form_response")).toBe("form.submitted");
    expect(eventForTrigger("scan_milestone")).toBe("scan.milestone");
    expect(isAutomationTrigger("code.created")).toBe(false);
  });
});
