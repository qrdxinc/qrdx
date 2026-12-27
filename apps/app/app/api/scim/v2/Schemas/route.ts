import {
  GROUP_SCHEMA,
  listResponse,
  scimJson,
  USER_SCHEMA,
} from "@/lib/scim/protocol";
import { withScim } from "../_lib/handle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const USER = {
  schemas: ["urn:ietf:params:scim:schemas:core:2.0:Schema"],
  id: USER_SCHEMA,
  name: "User",
  description: "A workspace member provisioned over SCIM.",
  attributes: [
    { name: "userName", type: "string", required: true, uniqueness: "server" },
    { name: "displayName", type: "string", required: false },
    { name: "active", type: "boolean", required: false },
    { name: "emails", type: "complex", multiValued: true, required: false },
  ],
};

const GROUP = {
  schemas: ["urn:ietf:params:scim:schemas:core:2.0:Schema"],
  id: GROUP_SCHEMA,
  name: "Group",
  description: "A group of provisioned users. QRdx roles stay as they are.",
  attributes: [
    { name: "displayName", type: "string", required: true },
    { name: "members", type: "complex", multiValued: true, required: false },
  ],
};

export async function GET(request: Request) {
  return withScim(request, async () =>
    scimJson(listResponse([USER, GROUP], 2, 1)),
  );
}
