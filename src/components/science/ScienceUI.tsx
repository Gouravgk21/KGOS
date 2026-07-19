import type { ReactNode } from 'react';

export function value(input: unknown, suffix = ''): string {
  if (input === null || input === undefined || input === '') return 'Not recorded';
  if (typeof input === 'boolean') return input ? 'Yes' : 'No';
  if (input instanceof Date) return input.toLocaleDateString('en-IN');
  if (typeof input === 'object' && input !== null && 'toString' in input) return `${input.toString()}${suffix}`;
  return `${String(input)}${suffix}`;
}

export function ScienceHeader({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <header className="border-b border-white/10 pb-5">
      <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.16em] text-emerald-400">{eyebrow}</p>
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">{title}</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-400">{description}</p>
    </header>
  );
}

export function Metric({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-[#202020] p-4">
      <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">{label}</p>
      <div className="mt-2 text-2xl font-semibold text-zinc-100">{children}</div>
      {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}

export function Panel({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border border-white/10 bg-[#202020]">
      <div className="border-b border-white/10 px-4 py-3">
        <h2 className="text-sm font-medium text-zinc-100">{title}</h2>
        {description && <p className="mt-1 text-xs text-zinc-500">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export function DataTable({ headers, children, empty }: { headers: string[]; children: ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-xs">
        <thead className="bg-black/10 text-[10px] uppercase tracking-wider text-zinc-500">
          <tr>{headers.map((header) => <th key={header} className="px-4 py-3 font-medium">{header}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-white/[0.06] text-zinc-300">
          {empty ? <tr><td colSpan={headers.length} className="px-4 py-10 text-center text-zinc-500">No records in the database.</td></tr> : children}
        </tbody>
      </table>
    </div>
  );
}

export function Cell({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return <td className={`max-w-[320px] px-4 py-3 align-top leading-5 ${strong ? 'font-medium text-zinc-100' : ''}`}>{children}</td>;
}

export function Status({ children }: { children: ReactNode }) {
  return <span className="inline-flex rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-zinc-300">{children}</span>;
}
