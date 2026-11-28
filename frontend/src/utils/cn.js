import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Merge Tailwind class names safely, with conflict resolution. */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}