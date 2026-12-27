export {
  createSalesforceClient,
  parseSalesforceInstanceUrl,
  revokeSalesforceToken,
  SALESFORCE_API_VERSION,
  SALESFORCE_BATCH_SIZE,
  SalesforceClient,
  type SalesforceLeadFields,
  soqlString,
} from "./client";
export { SALESFORCE_SCOPES, salesforceIntegration } from "./config";
export {
  SALESFORCE_TARGETS,
  salesforceLeads,
  scanTask,
  sendScansToSalesforce,
  upsertResponsesToSalesforce,
  withRequiredLeadFields,
} from "./sink";
