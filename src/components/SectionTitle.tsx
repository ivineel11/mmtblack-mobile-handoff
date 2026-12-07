import type { ReactNode } from 'react';

/**
 * A section's title: Earnings and Savings, Your Membership Benefits, About MMTBLACK, Compare Tier Benefits, as Figma
 * 3003:34009 draws it (Lato Heavy 18/26).
 */
export function SectionTitle({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  return (
    <h2 id={id} className={['sectionTitle', 'noLiga', className].filter(Boolean).join(' ')}>
      <span className="sectionLabel" data-bone="text">{children}</span>
    </h2>
  );
}
