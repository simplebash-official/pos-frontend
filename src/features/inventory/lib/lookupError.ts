import type { ApiError } from '@/shared/types/common';

/**
 * Whether the server answered and turned the request down (4xx), so "nothing found" is a fact.
 * No answer or a server fault says nothing about what was looked up.
 */
export const isRefusedByServer = (error: unknown): boolean => {
  const { statusCode } = error as Partial<ApiError>;
  return statusCode !== undefined && statusCode >= 400 && statusCode < 500;
};
