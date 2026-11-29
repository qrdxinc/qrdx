import { z } from "zod";
import { MODULE_FINISHES } from "./constants";

export { MODULE_FINISHES } from "./constants";

/** Zod schema of `finish`: one of MODULE_FINISHES. */
export const moduleFinishSchema = z.enum(MODULE_FINISHES);

/** How each dark module is surfaced (see MODULE_FINISHES). */
export type ModuleFinish = z.infer<typeof moduleFinishSchema>;
