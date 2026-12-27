import {
  deleteScimGroup,
  getScimGroup,
  replaceScimGroup,
} from "@/lib/scim/groups";
import { readScimBody } from "@/lib/scim/http";
import { groupResource, scimJson } from "@/lib/scim/protocol";
import { withScim } from "../../_lib/handle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  return withScim(request, async (organizationId, base) => {
    const { id } = await params;
    const row = await getScimGroup(organizationId, id);
    return scimJson(groupResource(row, base));
  });
}

export async function PUT(request: Request, { params }: Context) {
  return withScim(request, async (organizationId, base) => {
    const { id } = await params;
    const body = await readScimBody(request);
    if (body instanceof Response) return body;
    const row = await replaceScimGroup(organizationId, id, body);
    return scimJson(groupResource(row, base));
  });
}

export async function PATCH(request: Request, { params }: Context) {
  return withScim(request, async (organizationId, base) => {
    const { id } = await params;
    const body = await readScimBody(request);
    if (body instanceof Response) return body;
    const current = await getScimGroup(organizationId, id);
    const row = await replaceScimGroup(organizationId, id, {
      displayName:
        typeof body.displayName === "string"
          ? body.displayName
          : current.displayName,
      members: Array.isArray(body.members) ? body.members : current.members,
    });
    return scimJson(groupResource(row, base));
  });
}

export async function DELETE(request: Request, { params }: Context) {
  return withScim(request, async (organizationId) => {
    const { id } = await params;
    await deleteScimGroup(organizationId, id);
    return new Response(null, { status: 204 });
  });
}
