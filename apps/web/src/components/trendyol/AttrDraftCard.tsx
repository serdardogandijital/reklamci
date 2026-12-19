'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { apiError } from './types';
import { TyAttrChange, TyAttrItem } from './extra-types';

const statusStyle: Record<TyAttrChange['status'], [string, string]> = {
  DRAFT: ['Taslak', 'bg-slate-100 text-slate-700'],
  SENT: ['Trendyol onayında', 'bg-amber-100 text-amber-800'],
  APPLIED: ['Yayında', 'bg-green-100 text-green-800'],
  FAILED: ['Reddedildi', 'bg-red-100 text-red-800'],
};

type Value = { valueId: number | null; value: string };

function ValueInput({ item, v, disabled, onChange }: { item: TyAttrItem; v: Value; disabled: boolean; onChange: (v: Value) => void }) {
  const cls = 'w-full rounded-lg border border-slate-200 px-2 py-1 text-sm disabled:bg-slate-50';
  if (item.options.length) {
    return (
      <select
        aria-label={item.attributeName}
        disabled={disabled}
        className={cls}
        value={v.valueId ?? ''}
        onChange={(e) => {
          const id = e.target.value ? Number(e.target.value) : null;
          onChange({ valueId: id, value: item.options.find((o) => o.id === id)?.name ?? '' });
        }}
      >
        <option value="">— boş bırak —</option>
        {item.options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    );
  }
  return (
    <input aria-label={item.attributeName} disabled={disabled} className={cls} maxLength={200} value={v.value} placeholder="Boş bırakılırsa gönderilmez"
      onChange={(e) => onChange({ valueId: null, value: e.target.value })} />
  );
}

export function AttrDraftCard({ change, picked, onToggle }: { change: TyAttrChange; picked: boolean; onToggle: () => void }) {
  const qc = useQueryClient();
  const items = change.after.items ?? [];
  const [values, setValues] = useState<Record<number, Value>>(
    Object.fromEntries(items.map((i) => [i.attributeId, { valueId: i.attributeValueId, value: i.value }])),
  );
  const isDraft = change.status === 'DRAFT';
  const dirty = items.some((i) => values[i.attributeId]?.valueId !== i.attributeValueId || values[i.attributeId]?.value !== i.value);
  const save = useMutation({
    mutationFn: () =>
      api.patch(`/trendyol/changes/${change.id}/attributes`, {
        values: items.map((i) => ({ attributeId: i.attributeId, valueId: values[i.attributeId]?.valueId, value: values[i.attributeId]?.value })),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trendyol-attr-changes'] }),
  });
  const [label, style] = statusStyle[change.status];
  const filled = items.filter((i) => i.attributeValueId || i.value).length;

  return (
    <div className="rounded-xl border border-slate-100 p-4">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        {isDraft && <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={picked} disabled={dirty} onChange={onToggle} aria-label="Göndermek için seç" />}
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">{change.product?.title}</span>
        <span className="text-xs text-slate-500">{filled}/{items.length} önerildi</span>
        <span className={`rounded-full px-2 py-1 text-xs font-medium ${style}`}>{label}</span>
      </div>
      {change.error && <p className="mb-2 text-xs text-red-700">{change.error}</p>}
      <div className="grid gap-2 md:grid-cols-2">
        {items.map((i) => (
          <div key={i.attributeId}>
            <p className="mb-0.5 text-xs text-slate-500">
              {i.attributeName} {i.required && <span className="text-red-600">· zorunlu</span>}
            </p>
            <ValueInput item={i} disabled={!isDraft} v={values[i.attributeId] ?? { valueId: null, value: '' }} onChange={(v) => setValues({ ...values, [i.attributeId]: v })} />
            {i.reason && <p className="mt-0.5 text-[11px] text-slate-400">{i.reason}</p>}
          </div>
        ))}
      </div>
      {isDraft && dirty && (
        <div className="mt-3 flex items-center gap-3">
          <Button size="sm" variant="secondary" loading={save.isPending} onClick={() => save.mutate()}>Değişiklikleri kaydet</Button>
          <span className="text-xs text-slate-500">Kaydetmeden gönderilemez.</span>
        </div>
      )}
      {save.isError && <p role="alert" className="mt-2 text-sm text-red-700">{apiError(save.error)}</p>}
    </div>
  );
}
