import { useMediaQuery } from './useMediaQuery';

export function useIsMobile(breakpoint = 767) {
  return useMediaQuery(`(max-width: ${breakpoint}px)`);
}
