import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  createCodeSchema,
  createCodesBatch,
  enforceCreateRateLimit,
  getCode,
  updateCode,
} from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import {
  assertJson,
  MAX_BODY_BYTES,
  NO_STORE,
  resolveApiScope,
  serializeCode,
} from "@/app/api/v1/codes/_lib/api";
import { patchCodeSchema } from "@/app/api/v1/codes/_lib/schemas";
import { withApiUsage } from "@/lib/analytics/usage";
import { withApiQuotaHeaders } from "@/lib/api-quota";
import { HttpError, handleError } from "@/lib/error-response";
import { baseUrl } from "@/lib/metadata";
import { parseWithSchema, readJsonBody } from "@/lib/request-guards";

type Context = { params: Promise<{ action: string }> };

const ACTIONS = [
  "create_dynamic_code",
  "update_dynamic_code",
  "generate_qr_image",
] as const;
type ActionName = (typeof ACTIONS)[number];

const isAction = (value: string): value is ActionName =>
  (ACTIONS as readonly string[]).includes(value);

const updateIdSchema = z.string().trim().min(1).max(64);

const imageActionSchema = z.object({
  data: z.string().trim().min(1).max(2000),
  size: z.number().int().min(64).max(1024).optional(),
  format: z.enum(["png", "svg"]).optional(),
});

const handlePOST = withApiQuotaHeaders(
  async (req: NextRequest, { params }: Context) => {
    try {
      const { action } = await params;
      if (!isAction(action)) {
        throw new HttpError(
          404,
          "NOT_FOUND",
          "Unknown action. Use create_dynamic_code, update_dynamic_code or generate_qr_image.",
        );
      }
      const scope = await resolveApiScope(
        req,
        action === "generate_qr_image" ? "read" : "write",
      );
      assertJson(req);
      const raw = await readJsonBody(req, MAX_BODY_BYTES);

      if (action === "create_dynamic_code") {
        const input = parseWithSchema(createCodeSchema, raw);
        await enforceCreateRateLimit(scope.userId);
        const { codes } = await createCodesBatch(scope, [input], {
          via: "api",
        });
        return Response.json(
          { data: serializeCode(codes[0]) },
          { status: 201, headers: NO_STORE },
        );
      }

      if (action === "update_dynamic_code") {
        const body =
          raw && typeof raw === "object"
            ? (raw as Record<string, unknown>)
            : {};
        const id = parseWithSchema(updateIdSchema, body.id);
        const { id: _ignored, ...fields } = body;
        await getCode(scope, id);
        const code = await updateCode(
          scope,
          id,
          parseWithSchema(patchCodeSchema, fields),
        );
        return Response.json(
          { data: serializeCode(code) },
          { headers: NO_STORE },
        );
      }

      const input = parseWithSchema(imageActionSchema, raw);
      const size = input.size ?? 512;
      const format = input.format ?? "png";
      const imageUrl = new URL("/api/v1/qr", baseUrl.origin);
      imageUrl.searchParams.set("data", input.data);
      imageUrl.searchParams.set("size", String(size));
      imageUrl.searchParams.set("format", format);
      return Response.json(
        {
          data: {
            image_url: imageUrl.toString(),
            format,
            size,
          },
        },
        { headers: NO_STORE },
      );
    } catch (error) {
      return handleError(error, { route: "POST /api/v1/actions/[action]" });
    }
  },
);

export const POST = withApiUsage("actions", handlePOST);
