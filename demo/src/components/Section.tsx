import type { ReactNode } from "react";

interface SectionProps {
  no: string;
  title: string;
  sub?: string;
  description?: ReactNode;
  children: ReactNode;
  id?: string;
}

export default function Section({ no, title, sub, description, children, id }: SectionProps) {
  return (
    <section className="section" id={id}>
      <div className="section-head">
        <span className="section-no">{no}</span>
        <h2 className="section-title">{title}</h2>
        {sub && <span className="section-sub">{sub}</span>}
      </div>
      {description && <p className="section-desc">{description}</p>}
      {children}
    </section>
  );
}
