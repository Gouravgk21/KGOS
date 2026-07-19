'use client';

import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { db, type ContentPiece } from '@/db/database';
import { useLiveQuery } from '@/db/useLiveQueryMock';

const contentTypes: ContentPiece['type'][] = ['LinkedIn', 'Newsletter', 'Article', 'Tweet', 'Thread'];

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export default function ContentCalendarPage() {
  const content = useLiveQuery(() => db.contentPieces.toArray()) ?? [];
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<ContentPiece['type']>('LinkedIn');
  const [scheduledDate, setScheduledDate] = useState(dayKey(new Date()));

  const calendarDays = useMemo(() => {
    const start = new Date(month);
    start.setDate(1 - start.getDay());
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, [month]);

  const scheduled = content.filter((item) => item.scheduledDate || item.status === 'Scheduled');
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !scheduledDate) return;
    await db.contentPieces.add({
      title: title.trim(),
      type,
      status: 'Scheduled',
      scheduledDate: new Date(`${scheduledDate}T09:00:00`).toISOString(),
      platform: type === 'LinkedIn' ? 'LinkedIn' : undefined,
      createdAt: new Date().toISOString(),
    });
    setTitle('');
    setIsOpen(false);
  };

  return (
    <div className="page flex flex-col gap-6 animate-fade-in">
      <div className="page-header flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="eyebrow"><CalendarDays className="w-4 h-4" /> Publishing</div>
          <h1>Content calendar</h1>
          <p className="subtitle">Plan and schedule your next pieces of content.</p>
        </div>
        <button className="btn-primary" onClick={() => setIsOpen(true)}><Plus className="w-4 h-4" /> Schedule content</button>
      </div>

      <section className="card !p-0 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <button className="btn-icon" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft className="w-4 h-4" /></button>
          <h2 className="text-base font-semibold">{month.toLocaleDateString('en', { month: 'long', year: 'numeric' })}</h2>
          <button className="btn-icon" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight className="w-4 h-4" /></button>
        </div>
        <div className="grid grid-cols-7 border-b border-[var(--border-subtle)]">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <div className="px-3 py-2 text-[11px] font-medium text-[var(--text-muted)]" key={day}>{day}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {calendarDays.map((date) => {
            const key = dayKey(date);
            const entries = scheduled.filter((item) => item.scheduledDate?.startsWith(key));
            const inMonth = date.getMonth() === month.getMonth();
            return <div key={key} className={`min-h-28 border-r border-b border-[var(--border-subtle)] p-2 ${inMonth ? '' : 'opacity-40'}`}>
              <div className="text-xs text-[var(--text-secondary)] mb-2">{date.getDate()}</div>
              <div className="space-y-1">
                {entries.slice(0, 3).map((entry) => <div key={entry.id} className="rounded-md bg-white/[0.08] px-2 py-1 text-[11px] text-white truncate" title={entry.title}>{entry.title}</div>)}
              </div>
            </div>;
          })}
        </div>
      </section>

      {isOpen && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
        <form onSubmit={save} className="card w-full max-w-md !p-5 space-y-4">
          <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Schedule content</h2><button type="button" className="btn-icon" onClick={() => setIsOpen(false)} aria-label="Close"><X className="w-4 h-4" /></button></div>
          <label className="block text-sm">Title<input className="input mt-1.5" value={title} onChange={(event) => setTitle(event.target.value)} required /></label>
          <label className="block text-sm">Type<select className="input mt-1.5" value={type} onChange={(event) => setType(event.target.value as ContentPiece['type'])}>{contentTypes.map((option) => <option key={option}>{option}</option>)}</select></label>
          <label className="block text-sm">Publish date<input className="input mt-1.5" type="date" value={scheduledDate} onChange={(event) => setScheduledDate(event.target.value)} required /></label>
          <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setIsOpen(false)}>Cancel</button><button className="btn-primary" type="submit">Schedule</button></div>
        </form>
      </div>}
    </div>
  );
}
