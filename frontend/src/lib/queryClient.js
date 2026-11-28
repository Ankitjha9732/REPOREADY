import { QueryClient } from '@tanstack/react-query';

/**
 * Global TanStack Query client.
 * Options are tuned for our REST API usage (long-lived, localhost backend).
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});