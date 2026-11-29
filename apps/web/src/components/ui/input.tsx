import type { ComponentProps } from 'react';

export function Input({ className = '', ...props }: ComponentProps<'input'>) {
  return (
    <input
      data-slot="input"
      className={`min-w-0 tabular-nums disabled:cursor-not-allowed ${className}`}
      {...props}
    />
  );
}
