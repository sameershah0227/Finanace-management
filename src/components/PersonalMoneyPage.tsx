'use client';

import React, { useMemo, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, ImageSquare, NotePencil, Plus, ShieldCheck, Trash, Wallet, X } from '@phosphor-icons/react';
import type { PersonalMoneyRecord } from '@/src/types';
import { cn, fileToDataUrl, formatDate, formatDateLong, formatPKR, monthKey, monthLabel, todayISO, uid } from '@/src/lib/format';

const micro = 'text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7C8790]';
const inputCls = 'w-full rounded-xl border border-[#DCE4E8] bg-white px-3 py-2.5 text-[13px] text-[#182126] outline-none transition focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/10 placeholder:text-[#A0AAB1]';

function Card({ title, subtitle, action, children, className }: { title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-2xl border border-[#E8E4F1] bg-white p-5 shadow-card', className)}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-bold tracking-[-0.01em] text-[#182126]">{title}</h3>
          {subtitle ? <p className="mt-1 text-[11px] leading-relaxed text-[#7C8790]">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function PersonalMoneyPage({
  personalMoney,
  addOpen,
  onOpenAdd,
  onCloseAdd,
  onSetAmount,
  onAdjustAmount,
  onAddRecord,
  onDeleteRecord,
  onPreviewPhoto,
}: {
  personalMoney: { amount: number; records: PersonalMoneyRecord[] };
  addOpen: boolean;
  onOpenAdd: () => void;
  onCloseAdd: () => void;
  onSetAmount: (value: number) => void;
  onAdjustAmount: (delta: number) => void;
  onAddRecord: (record: Omit<PersonalMoneyRecord, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onDeleteRecord: (id: string) => void;
  onPreviewPhoto: (src: string) => void;
}) {
  const [setMode, setSetMode] = useState(false);
  const [setAmount, setSetAmount] = useState('');
  const [setMsg, setSetMsg] = useState('');
  const [monthFilter, setMonthFilter] = useState('all');

  const monthOptions = useMemo(() => {
    const s = new Set<string>();
    personalMoney.records.forEach((r) => s.add(monthKey(r.date)));
    s.add(monthKey(todayISO()));
    return [...s].sort().reverse();
  }, [personalMoney.records]);

  const records = useMemo(() =>
    [...personalMoney.records]
      .filter((r) => monthFilter === 'all' ? true : monthKey(r.date) === monthFilter)
      .sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt)),
    [personalMoney.records, monthFilter],
  );

  const totalIn = personalMoney.records.filter((r) => r.direction === 'in').reduce((s, r) => s + r.amount, 0);
  const totalOut = personalMoney.records.filter((r) => r.direction === 'out').reduce((s, r) => s + r.amount, 0);

  const applySet = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(setAmount);
    if (!Number.isFinite(amt) || amt < 0) { setSetMsg('Enter a valid amount.'); return; }
    onSetAmount(Math.round(amt * 100) / 100);
    setSetMsg('Personal money amount saved.');
    setSetAmount('');
    window.setTimeout(() => setSetMsg(''), 2200);
  };

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl border border-[#DED5F0] bg-gradient-to-br from-[#F8F5FF] via-white to-[#F4FAFF] p-6 shadow-card">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#7C3AED]/[0.06]" />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E3DAF6] bg-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-[#6D3BC7] shadow-sm">
              <ShieldCheck className="h-4 w-4" weight="fill" /> Separate personal audit money
            </div>
            <p className={cn(micro, 'mt-5 !text-[#7C8790]')}>My Personal Money</p>
            <p className="mt-1 text-4xl font-extrabold tracking-[-0.03em] text-[#182126] sm:text-5xl tabular-nums">{formatPKR(personalMoney.amount)}</p>
            <p className="mt-2 max-w-xl text-[12px] leading-relaxed text-[#66727B]">
              This amount is separate from your total balance, cash, bank, and audit notes. It changes only when you update it here.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setSetMode((v) => !v)} className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#DED5F0] bg-white px-4 py-2.5 text-[12px] font-semibold text-[#6D3BC7] hover:bg-[#F8F5FF]">
              <NotePencil className="h-4 w-4" /> {setMode ? 'Cancel' : 'Set exact amount'}
            </button>
            <button type="button" onClick={onOpenAdd} className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#6D3BC7] px-4 py-2.5 text-[12px] font-bold text-white hover:bg-[#5B2BAD]">
              <Plus className="h-4 w-4" /> Add money record
            </button>
          </div>
        </div>

        {setMode ? (
          <form onSubmit={applySet} className="relative mt-5 max-w-md rounded-2xl border border-[#E3DAF6] bg-white p-4">
            <label className={`${micro} mb-1.5 block`}>New personal money amount (Rs)</label>
            <div className="flex flex-wrap gap-2">
              <input type="number" min={0} step="1" value={setAmount} onChange={(e) => setSetAmount(e.target.value)} className={`${inputCls} max-w-[220px]`} placeholder="e.g. 5000" required />
              <button type="submit" className="cursor-pointer rounded-xl bg-[#6D3BC7] px-4 py-2.5 text-[12px] font-bold text-white hover:bg-[#5B2BAD]">Save amount</button>
            </div>
            {setMsg ? <p className="mt-2 text-[11px] text-[#1E7A45]">{setMsg}</p> : null}
          </form>
        ) : null}
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E8E4F1] bg-white p-5 shadow-card">
          <p className={micro}>Money added here</p>
          <p className="mt-2 text-2xl font-extrabold tracking-[-0.02em] text-[#1E7A45] tabular-nums">{formatPKR(totalIn)}</p>
          <p className="mt-1 text-[11px] text-[#7C8790]">{personalMoney.records.filter((r) => r.direction === 'in').length} records</p>
        </div>
        <div className="rounded-2xl border border-[#E8E4F1] bg-white p-5 shadow-card">
          <p className={micro}>Money removed here</p>
          <p className="mt-2 text-2xl font-extrabold tracking-[-0.02em] text-[#C44B4B] tabular-nums">{formatPKR(totalOut)}</p>
          <p className="mt-1 text-[11px] text-[#7C8790]">{personalMoney.records.filter((r) => r.direction === 'out').length} records</p>
        </div>
        <div className="rounded-2xl border border-[#E8E4F1] bg-white p-5 shadow-card">
          <p className={micro}>Net change</p>
          <p className={cn('mt-2 text-2xl font-extrabold tracking-[-0.02em] tabular-nums', totalIn - totalOut >= 0 ? 'text-[#1E7A45]' : 'text-[#C44B4B]')}>{formatPKR(totalIn - totalOut)}</p>
          <p className="mt-1 text-[11px] text-[#7C8790]">Only from personal money records</p>
        </div>
      </div>

      <Card title="Personal money records" subtitle="Dated updates with description and optional photo. This does not affect your main accounts." action={
        <select value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} className="rounded-xl border border-[#DEE5E9] bg-white px-3 py-2 text-[10px] font-bold uppercase tracking-[0.08em] text-[#66727B] outline-none focus:border-[#7C3AED]">
          <option value="all">All months</option>
          {monthOptions.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
        </select>
      }>
        {records.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DED5F0] bg-[#FAF8FF] px-4 py-10 text-center">
            <p className="text-[12px] leading-relaxed text-[#7C8790]">No personal money records yet. Set an amount or add a dated money record.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {records.map((r) => (
              <div key={r.id} className="flex flex-wrap items-start gap-3 rounded-2xl border border-[#ECE8F5] bg-[#FCFBFF] px-4 py-4">
                <span className={cn('mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl', r.direction === 'in' ? 'bg-[#EAF8EE] text-[#1E7A45]' : 'bg-[#FDECEC] text-[#C44B4B]')}>
                  {r.direction === 'in' ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[13px] font-semibold text-[#182126]">{r.title || (r.direction === 'in' ? 'Money added' : 'Money used')}</p>
                    <span className="text-[11px] text-[#7C8790] tabular-nums">{formatDate(r.date)}</span>
                  </div>
                  {r.description ? <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-[#66727B]">{r.description}</p> : null}
                </div>
                {r.photoDataUrl ? (
                  <button type="button" onClick={() => onPreviewPhoto(r.photoDataUrl!)} className="h-14 w-14 cursor-pointer overflow-hidden rounded-xl border border-[#E3E8EC] bg-white p-0">
                    <img src={r.photoDataUrl} alt="Personal money record" className="h-full w-full object-cover" />
                  </button>
                ) : null}
                <p className={cn('tabular-nums text-[13px] font-bold whitespace-nowrap', r.direction === 'in' ? 'text-[#1E7A45]' : 'text-[#C44B4B]')}>
                  {r.direction === 'in' ? '+' : '-'}{formatPKR(r.amount)}
                </p>
                <button type="button" onClick={() => { if (window.confirm('Delete this personal money record?')) onDeleteRecord(r.id); }} className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#9AA5AD] hover:bg-[#FDECEC] hover:text-[#C44B4B]">
                  <Trash className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {addOpen ? (
        <PersonalMoneyModal
          today={todayISO()}
          onClose={onCloseAdd}
          onSave={(record) => {
            onAddRecord(record);
            onAdjustAmount(record.direction === 'in' ? record.amount : -record.amount);
            onCloseAdd();
          }}
        />
      ) : null}

      <div className="rounded-2xl border border-[#DED5F0] bg-[#F8F5FF] p-4 text-[11px] leading-relaxed text-[#66727B]">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#6D3BC7]"><Wallet className="h-4 w-4" /></span>
          <p>
            This component is only for your separate personal money audit. It is not included in the dashboard total balance, cash, bank balance, transactions, or regular audit notes.
          </p>
        </div>
      </div>
    </div>
  );
}

function PersonalMoneyModal({ today, onClose, onSave }: { today: string; onClose: () => void; onSave: (record: Omit<PersonalMoneyRecord, 'id' | 'createdAt' | 'updatedAt'>) => void }) {
  const [date, setDate] = useState(today);
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>();
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const pickPhoto = async (file?: File | null) => {
    if (!file) return;
    if (file.size > 2_500_000) { setError('Image is too large. Please use an image under 2.5 MB.'); return; }
    try { setPhotoDataUrl(await fileToDataUrl(file)); setError(''); } catch { setError('Could not read that image.'); }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) { setError('Enter a valid amount greater than 0.'); return; }
    onSave({ date, direction, amount: Math.round(amt * 100) / 100, title: title.trim(), description: description.trim(), photoDataUrl });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142126]/40 px-4 py-6 backdrop-blur-[2px]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="max-h-[calc(100vh-48px)] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#E8E4F1] bg-white p-6 shadow-soft">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className={micro}>My Personal Money</p>
            <h2 className="mt-1 text-xl font-bold tracking-[-0.02em] text-[#182126]">Add money record</h2>
            <p className="mt-1 text-[12px] text-[#7C8790]">Saved with date and separate from all main balances.</p>
          </div>
          <button type="button" onClick={onClose} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#DEE5E9] text-[#66727B] hover:bg-[#F7F9FA]" aria-label="Close"><X className="h-4 w-4" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className={`${micro} mb-1.5 block`}>Direction</label>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setDirection('in')} className={cn('cursor-pointer rounded-xl border px-3 py-2.5 text-[12px] font-semibold', direction === 'in' ? 'border-[#BFE8CD] bg-[#F2FBF5] text-[#1E7A45]' : 'border-[#DEE5E9] bg-white text-[#66727B]')}>Money in</button>
              <button type="button" onClick={() => setDirection('out')} className={cn('cursor-pointer rounded-xl border px-3 py-2.5 text-[12px] font-semibold', direction === 'out' ? 'border-[#F3C7C7] bg-[#FDECEC] text-[#C44B4B]' : 'border-[#DEE5E9] bg-white text-[#66727B]')}>Money out</button>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className={`${micro} mb-1.5 block`}>Date</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} required /></div>
            <div><label className={`${micro} mb-1.5 block`}>Amount (Rs)</label><input type="number" min={0} step="1" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} placeholder="e.g. 1000" required /></div>
          </div>
          <div><label className={`${micro} mb-1.5 block`}>Title (optional)</label><input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} placeholder="e.g. Saved aside, used for personal work" /></div>
          <div><label className={`${micro} mb-1.5 block`}>Description</label><textarea value={description} onChange={(e) => setDescription(e.target.value)} className={`${inputCls} min-h-[88px] resize-y`} placeholder="Write details about this personal money update..." /></div>
          <div>
            <label className={`${micro} mb-1.5 block`}>Photo (optional)</label>
            <div className="flex flex-wrap items-center gap-3">
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void pickPhoto(e.target.files?.[0])} />
              <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#DEE5E9] bg-white px-3 py-2.5 text-[12px] font-semibold text-[#66727B] hover:bg-[#FAFBFC]"><ImageSquare className="h-4 w-4" /> {photoDataUrl ? 'Change photo' : 'Upload photo'}</button>
              {photoDataUrl ? <button type="button" onClick={() => setPhotoDataUrl(undefined)} className="cursor-pointer text-[11px] font-semibold text-[#C44B4B]">Remove</button> : <span className="text-[11px] text-[#9AA5AD]">Under 2.5 MB</span>}
            </div>
            {photoDataUrl ? <img src={photoDataUrl} alt="Preview" className="mt-3 max-h-40 rounded-xl border border-[#E8E4F1] bg-white object-contain" /> : null}
          </div>
          {error ? <p className="rounded-xl bg-[#FDECEC] px-3 py-2.5 text-[12px] text-[#C44B4B]">{error}</p> : null}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="cursor-pointer rounded-xl border border-[#DEE5E9] px-4 py-2.5 text-[12px] font-semibold text-[#66727B]">Cancel</button>
            <button type="submit" className="cursor-pointer rounded-xl bg-[#6D3BC7] px-4 py-2.5 text-[12px] font-bold text-white hover:bg-[#5B2BAD]">Save record</button>
          </div>
        </form>
      </div>
    </div>
  );
}
