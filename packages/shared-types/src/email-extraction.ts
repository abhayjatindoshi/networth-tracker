import { z } from "zod/v4";

export const transactionSchema = z.object({
  date: z.string(),
  description: z.string(),
  amount: z.number(),
  type: z.enum(["debit", "credit"]),
});

export const balanceSchema = z.object({
  current: z.number(),
  available: z.number().optional(),
});

export const accountMetadataSchema = z.object({
  accountNumberLast4: z.string().optional(),
  micr: z.string().optional(),
  swift: z.string().optional(),
});

export const emailExtractionSchema = z.object({
  type: z.enum(["balance_update", "transaction_alert", "statement", "unknown"]),
  institutionName: z.string(),
  accountIdentifier: z.string(),
  accountType: z.enum(["checking", "savings", "credit_card", "loan", "investment", "other"]),
  balances: balanceSchema.optional(),
  transactions: z.array(transactionSchema).default([]),
  metadata: accountMetadataSchema.default({}),
  confidence: z.number().min(0).max(1),
});

export type EmailExtraction = z.infer<typeof emailExtractionSchema>;
export type Transaction = z.infer<typeof transactionSchema>;
export type Balance = z.infer<typeof balanceSchema>;
export type AccountMetadata = z.infer<typeof accountMetadataSchema>;
