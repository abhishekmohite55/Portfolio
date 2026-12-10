import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Class-name helper that Vengeance UI / shadcn components expect at @/lib/utils.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
