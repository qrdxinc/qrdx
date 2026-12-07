import { writeFileSync } from "node:fs";
import { generateTypes, OUTPUT } from "./openapi-types.ts";

writeFileSync(OUTPUT, await generateTypes());
console.log(`Wrote ${OUTPUT}`);
