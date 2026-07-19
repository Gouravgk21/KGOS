import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  interactive?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
}

export default function Card({
  children,
  className = '',
  header,
  footer,
  interactive = false,
  onClick,
  style
}: CardProps) {
  const cardClass = `card !p-0 ${interactive ? 'card-interactive cursor-pointer' : ''} ${className}`.trim();

  return (
    <div className={cardClass} onClick={onClick} style={style}>
      {header && <div className="card-header border-b border-[var(--border-subtle)] px-5 py-4 font-semibold text-zinc-200">{header}</div>}
      <div className="card-body p-5">{children}</div>
      {footer && <div className="card-footer border-t border-[var(--border-subtle)] px-5 py-4 text-xs text-zinc-500">{footer}</div>}
    </div>
  );
}
