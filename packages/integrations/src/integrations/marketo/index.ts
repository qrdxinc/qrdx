export {
  createMarketoClient,
  MARKETO_BATCH_SIZE,
  MarketoClient,
  type MarketoCredentials,
  mintMarketoToken,
  parseMarketoCredentials,
  parseMunchkinId,
  verifyMarketoCredentials,
} from "./client";
export { marketoIntegration } from "./config";
export {
  MARKETO_TARGETS,
  marketoLeads,
  scanActivity,
  scanLeadEmail,
  sendScansToMarketo,
  upsertResponsesToMarketo,
} from "./sink";
