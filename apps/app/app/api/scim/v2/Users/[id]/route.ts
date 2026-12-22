import { readScimBody } from "@/lib/scim/http";
import { patchActive, scimJson, userResource } from "@/lib/scim/protocol";
import {
  deleteScimUser,
  getScimUser,
  replaceScimUser,
  setScimUser,
} from "@/lib/scim/users";
import { withScim } from "../../_lib/handle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  return withScim(request, async (organizationId, base) => {
    const { id } = await params;
    const row = await getScimUser(organizationId, id);
    return scimJson(userResource(row, base));
  });
}

export async function PUT(request: Request, { params }: Context) {
  return withScim(request, async (organizationId, base) => {
    const { id } = await params;
    const body = await readScimBody(request);
    if (body instanceof Response) return body;
    const row = await replaceScimUser(organizationId, id, body);
    return scimJson(userResource(row, base));
  });
}

export async function PATCH(request: Request, { params }: Context) {
  return withScim(request, async (organizationId, base) => {
    const { id } = await params;
    const body = await readScimBody(request);
    if (body instanceof Response) return body;
    const current = await getScimUser(organizationId, id);
    const active = patchActive(body);
    const row = await setScimUser(organizationId, id, {
      email: current.userName,
      displayName: current.displayName ?? current.userName,
      active: active ?? current.active,
    });
    return scimJson(userResource(row, base));
  });
}

export async function DELETE(request: Request, { params }: Context) {
  return withScim(request, async (organizationId) => {
    const { id } = await params;
    await deleteScimUser(organizationId, id);
    return new Response(null, { status: 204 });
  });
}
