export const FREE_TIER_ERRORS = {
  unavailable: "FREE_TIER_UNAVAILABLE",
  quota: "QUOTA_EXCEEDED",
} as const;

export const freeTierErrorCode = (status: number) => (status === 429 ? FREE_TIER_ERRORS.quota : null);

export const hasFreeTierError = (error: unknown, code: string) => error instanceof Error && error.message.includes(code);
