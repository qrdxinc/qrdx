import {
  GROUP_SCHEMA,
  listResponse,
  scimJson,
  USER_SCHEMA,
} from "@/lib/scim/protocol";
import { withScim } from "../_lib/handle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TYPES = [
  {
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:ResourceType"],
    id: "User",
    name: "User",
    endpoint: "/Users",
    schema: USER_SCHEMA,
  },
  {
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:ResourceType"],
    id: "Group",
    name: "Group",
    endpoint: "/Groups",
    schema: GROUP_SCHEMA,
  },
];

export async function GET(request: Request) {
  return withScim(request, async () => scimJson(listResponse(TYPES, 2, 1)));
}
