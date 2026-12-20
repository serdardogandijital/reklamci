'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, ScanSearch, X, Clock } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Avatar, ErrorBox, Textarea, fmtNum, fmtDate } from './shared';
import { AdRadarResult, type RadarScan } from './AdRadarResult';

interface Company {
  pageId: string;
  name: string;
  image: string | null;
  likes: number | null;
  igUsername: string | null;
  igFollowers: number | null;
  category: string | null;
}

type ScanRow = Pick<RadarScan, 'id' | 'brands' | 'country' | 'status' | 'stage' | 'adCount' | 'error' | 'createdAt'>;

const COUNTRIES = [
  ['TR', 'Türkiye'],
  ['ALL', 'Tüm ülkeler'],
  ['DE', 'Almanya'],
  ['NL', 'Hollanda'],
  ['GB', 'Birleşik Krallık'],
  ['US', 'ABD'],
  ['AZ', 'Azerbaycan'],
] as const;

export function AdRadarPanel() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Company[]>([]);
  const [country, setCountry] = useState('TR');
  const [myContext, setMyContext] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const search = useMutation({
    mutationFn: (query: string) => api.get('/ad-radar/search', { params: { q: query } }).then((r) => r.data as Company[]),
  });

  const scans = useQuery({
    queryKey: ['radar-scans'],
    queryFn: () => api.get('/ad-radar/scans').then((r) => r.data as ScanRow[]),
  });

  const current = useQuery({
    queryKey: ['radar-scan', openId],
    enabled: !!openId,
    queryFn: () => api.get(`/ad-radar/scans/${openId}`).then((r) => r.data as RadarScan),
    refetchInterval: (query) => (query.state.data?.status === 'RUNNING' ? 3000 : false),
  });

  const start = useMutation({
    mutationFn: () =>
      api
        .post('/ad-radar/scans', { brands: picked.map(({ pageId, name, image }) => ({ pageId, name, image })), country, myContext })
        .then((r) => r.data as ScanRow),
    onSuccess: (s) => {
      setOpenId(s.id);
      qc.invalidateQueries({ queryKey: ['radar-scans'] });
      qc.invalidateQueries({ queryKey: ['credits'] });
    },
  });

  // Tarama bitince geçmiş listesini tazele
  const status = current.data?.status;
  useEffect(() => {
    if (status && status !== 'RUNNING') qc.invalidateQueries({ queryKey: ['radar-scans'] });
  }, [status, qc]);

  // İlk açılışta son biten taramayı göster
  useEffect(() => {
    if (!openId && scans.data?.length) setOpenId(scans.data[0].id);
  }, [scans.data, openId]);

  const toggle = (c: Company) =>
    setPicked((p) => (p.some((x) => x.pageId === c.pageId) ? p.filter((x) => x.pageId !== c.pageId) : p.length >= 5 ? p : [...p, c]));

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <div className="mb-1 flex items-center gap-2">
          <ScanSearch className="h-4 w-4 text-brand-600" />
          <h2 className="font-semibold text-slate-900">Reklam Radarı</h2>
        </div>
        <p className="mb-4 text-sm text-slate-500">
          Rakip markaların Meta Reklam Kütüphanesi'ndeki tüm reklamlarını çeker; her reklamın hook'unu, teklifini ve açısını çözer.
          Uzun süre yayında kalan ve çok kopyası olan reklamları kazanan olarak işaretler, size göre reklam fikirleri yazar.
        </p>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim().length >= 2) search.mutate(q.trim());
          }}
        >
          <Input placeholder="Rakip marka adı (ör. Mavi, Koton, Trendyol mağazası)" value={q} onChange={(e) => setQ(e.target.value)} />
          <Button type="submit" variant="secondary" loading={search.isPending}>
            <Search className="h-4 w-4" /> Ara
          </Button>
        </form>
        <div className="mt-3">
          <ErrorBox error={search.error} />
        </div>

        {search.data && (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {search.data.length === 0 && <div className="text-sm text-slate-500">Reklam kütüphanesinde bu adla marka bulunamadı.</div>}
            {search.data.map((c) => {
              const on = picked.some((x) => x.pageId === c.pageId);
              return (
                <button
                  key={c.pageId}
                  type="button"
                  onClick={() => toggle(c)}
                  className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors ${
                    on ? 'border-brand-600 bg-brand-50' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <Avatar src={c.image} name={c.name} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-slate-900">{c.name}</div>
                    <div className="truncate text-xs text-slate-500">
                      {c.igUsername ? `@${c.igUsername} · ${fmtNum(c.igFollowers)} takipçi` : `${fmtNum(c.likes)} beğeni`}
                      {c.category ? ` · ${c.category}` : ''}
                    </div>
                  </div>
                  <span className={`text-xs font-medium ${on ? 'text-brand-700' : 'text-slate-400'}`}>{on ? 'Seçildi' : 'Seç'}</span>
                </button>
              );
            })}
          </div>
        )}

        {picked.length > 0 && (
          <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap gap-2">
              {picked.map((c) => (
                <span key={c.pageId} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-800">
                  {c.name}
                  <button type="button" onClick={() => toggle(c)} aria-label={`${c.name} çıkar`} className="text-slate-400 hover:text-slate-700">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
              <span className="self-center text-xs text-slate-400">{picked.length}/5 marka</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
              <label className="flex flex-col gap-1">
                <span className="text-sm font-medium text-slate-700">Reklamların gösterildiği ülke</span>
                <select className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm" value={country} onChange={(e) => setCountry(e.target.value)}>
                  {COUNTRIES.map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <Textarea
                label="Kendi işiniz (isteğe bağlı — fikirler buna göre yazılır)"
                rows={2}
                placeholder="ör. El yapımı deri çanta, 25-45 kadın, Instagram'dan DM ile satış"
                value={myContext}
                onChange={(e) => setMyContext(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-3">
              <Button loading={start.isPending} onClick={() => start.mutate()}>
                <ScanSearch className="h-4 w-4" /> Taramayı başlat · 5 kredi
              </Button>
              <span className="text-xs text-slate-500">Marka başına ~90 reklam çekilir, 1-3 dakika sürer. Hata olursa kredi iade edilir.</span>
            </div>
            <ErrorBox error={start.error} />
          </div>
        )}
      </Card>

      {(scans.data?.length ?? 0) > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {scans.data!.map((s) => (
            <button
              key={s.id}
              onClick={() => setOpenId(s.id)}
              className={`shrink-0 rounded-lg border px-3 py-2 text-left text-xs ${openId === s.id ? 'border-brand-600 bg-white' : 'border-slate-200 bg-slate-50 hover:bg-white'}`}
            >
              <div className="font-medium text-slate-800">{s.brands.map((b) => b.name).join(', ').slice(0, 48)}</div>
              <div className="flex items-center gap-1 text-slate-500">
                <Clock className="h-3 w-3" /> {fmtDate(s.createdAt)} · {s.country} ·{' '}
                {s.status === 'DONE' ? `${s.adCount} reklam` : s.status === 'RUNNING' ? 'sürüyor' : 'başarısız'}
              </div>
            </button>
          ))}
        </div>
      )}

      {current.data && <AdRadarResult scan={current.data} />}
    </div>
  );
}
