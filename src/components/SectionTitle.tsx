import type { ReactNode } from 'react';

/**
 * A section's title: Earnings and Savings, Your Membership Benefits, About MMTBLACK, Compare Tier Benefits. Light draws
 * it as Figma 3003:34009 does (Lato Heavy 18/26); dark as an eyebrow between two rules (Figma 3163:10288). The rules
 * only show in dark (global.css).
 */
export function SectionTitle({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  return (
    <h2 id={id} className={['sectionTitle', 'noLiga', className].filter(Boolean).join(' ')}>
      <span className="sectionRule" aria-hidden="true" />
      <span className="sectionLabel" data-bone="text">{children}</span>
      <span className="sectionRule" aria-hidden="true" />
    </h2>
  );
}
