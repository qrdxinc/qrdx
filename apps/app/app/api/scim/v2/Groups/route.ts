import { createScimGroup, listScimGroups } from "@/lib/scim/groups";
import { readScimBody } from "@/lib/scim/http";
import {
  groupResource,
  listResponse,
  pageParams,
  parseScimFilter,
  scimError,
  scimJson,
} from "@/lib/scim/protocol";
import { withScim } from "../_lib/handle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withScim(request, async (organizationId, base) => {
    const url = new URL(request.url);
    const filterRaw = url.searchParams.get("filter");
    const filter = parseScimFilter(filterRaw);
    if (filterRaw && !filter) {
      return scimError(
        400,
        'Use a filter like displayName eq "Engineering".',
        "invalidFilter",
      );
    }
    const { startIndex, count } = pageParams(url);
    const { rows, total } = await listScimGroups(
      organizationId,
      filter,
      startIndex,
      count,
    );
    return scimJson(
      listResponse(
        rows.map((row) => groupResource(row, base)),
        total,
        startIndex,
      ),
    );
  });
}

export async function POST(request: Request) {
  return withScim(request, async (organizationId, base) => {
    const body = await readScimBody(request);
    if (body instanceof Response) return body;
    const row = await createScimGroup(organizationId, body);
    return scimJson(groupResource(row, base), 201);
  });
}
