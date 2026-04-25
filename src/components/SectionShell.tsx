import type { PropsWithChildren } from 'react';

type SectionShellProps = PropsWithChildren<{
  className?: string;
}>;

export function SectionShell({ children, className = '' }: SectionShellProps) {
  return (
    <section className={`mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 ${className}`}>
      {children}
    </section>
  );
}
