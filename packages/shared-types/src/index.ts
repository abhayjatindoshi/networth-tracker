// @myapp/shared-types — Zod schemas and TypeScript interfaces shared across apps
export {
  transactionSchema,
  balanceSchema,
  accountMetadataSchema,
  emailExtractionSchema,
} from "./email-extraction";
export type {
  EmailExtraction,
  Transaction,
  Balance,
  AccountMetadata,
} from "./email-extraction";
