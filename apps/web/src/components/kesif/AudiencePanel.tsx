'use client';

import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Target, Copy, CheckCheck } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { ErrorBox, fmtNum } from './shared';

interface Interest {
  id: string;
  name: string;
  path: string[];
  sizeLower: number | null;
  sizeUpper: number | null;
  matchedBy: string;
}

interface AudienceResult {
  searchedTerms: string[];
  interests: Interest[];
  targetingTemplate: Record<string, unknown>;
}

export function AudiencePanel({ presetTerms }: { presetTerms: string[] }) {
  const [terms, setTerms] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);

  const run = useMutation({
    mutationFn: (t: string) => api.post('/prospect/audience', { terms: t }).then((r) => r.data as AudienceResult),
    onSuccess: (d) => setPicked(new Set(d.interests.slice(0, 8).map((i) => i.id))),
  });

  useEffect(() => {
    if (presetTerms.length) {
      const t = presetTerms.join(', ');
      setTerms(t);
      run.mutate(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetTerms]);

  const chosen = (run.data?.interests ?? []).filter((i) => picked.has(i.id));
  const targeting = {
    geo_locations: { countries: ['TR'] },
    age_min: 18,
    age_max: 65,
    flexible_spec: [{ interests: chosen.map((i) => ({ id: i.id, name: i.name })) }],
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(targeting, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <div className="mb-1 flex items-center gap-2">
          <Target className="h-4 w-4 text-brand-600" />
          <h2 className="font-semibold text-slate-900">Rakibin kitlesine ulaş: Meta ilgi alanları</h2>
        </div>
        <p className="mb-4 text-sm text-slate-500">
          Sektörü, rakip markayı veya kitleyi yaz. Meta'nın kendi ilgi alanı veritabanından eşleşenleri ve önerileri getirir, alakasızları AI ayıklar.
          Kendi müşteri listenden benzer kitle ile birlikte kullanınca en iyi sonucu verir.
        </p>
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <div className="flex-1">
            <Input label="Terimler (virgülle)" placeholder="kadın kuaförü, saç bakımı, keratin" value={terms} onChange={(e) => setTerms(e.target.value)} />
          </div>
          <Button loading={run.isPending} disabled={!terms.trim()} onClick={() => run.mutate(terms)}>
            İlgi alanlarını bul
          </Button>
        </div>
        <div className="mt-3">
          <ErrorBox error={run.error} />
        </div>
      </Card>

      {run.data && (
        <Card padding="none">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3 text-sm text-slate-600">
            <span>
              {run.data.interests.length} ilgi alanı · <b className="text-slate-900">{chosen.length}</b> seçili
            </span>
            <Button size="sm" variant="secondary" disabled={!chosen.length} onClick={copy}>
              {copied ? <CheckCheck className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
              Hedefleme JSON'unu kopyala
            </Button>
          </div>
          <ul className="divide-y divide-slate-100">
            {run.data.interests.map((i) => (
              <li key={i.id} className="flex items-center gap-3 px-5 py-2.5">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-brand-600"
                  checked={picked.has(i.id)}
                  onChange={(e) => {
                    const next = new Set(picked);
                    if (e.target.checked) next.add(i.id);
                    else next.delete(i.id);
                    setPicked(next);
                  }}
                  aria-label={i.name}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-slate-900">{i.name}</div>
                  <div className="truncate text-xs text-slate-500">{i.path.join(' › ')}</div>
                </div>
                <div className="text-right text-xs tabular-nums text-slate-600">
                  {fmtNum(i.sizeUpper)}
                  <div className="text-[11px] text-slate-400">{i.matchedBy}</div>
                </div>
              </li>
            ))}
          </ul>
          <details className="border-t border-slate-100 px-5 py-3 text-xs">
            <summary className="cursor-pointer text-slate-500">Hedefleme JSON'u (Meta reklam seti `targeting` alanı)</summary>
            <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-50 p-3 text-slate-700">{JSON.stringify(targeting, null, 2)}</pre>
          </details>
        </Card>
      )}
    </div>
  );
}
