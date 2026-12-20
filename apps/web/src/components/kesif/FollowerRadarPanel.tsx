'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Users, Clock, Search } from 'lucide-react';
import { api, downloadFile } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { ErrorBox, fmtNum, fmtDate } from './shared';

interface FollowLead {
  username: string;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  emailSource: string;
  phoneSource: string;
  emailType: 'b2b' | 'b2c' | 'unknown';
  confidence: 'verified' | 'high' | 'medium' | 'low' | 'none';
  confidenceScore: number;
  followers: number | null;
  following: number | null;
  isBusiness: boolean;
  isVerified: boolean;
  category: string | null;
  city: string | null;
  bio: string | null;
  profileUrl: string;
}

interface FollowScanRow {
  id: string;
  competitorName: string;
  igUsername: string;
  limit: number;
  deep: boolean;
  status: 'RUNNING' | 'DONE' | 'FAILED';
  stage: string | null;
  followerCount: number;
  error: string | null;
  createdAt: string;
}

interface FollowScan extends FollowScanRow {
  followers: FollowLead[];
  summary: { total: number; email: number; phone: number; website: number };
}

const CONF_RANK: Record<FollowLead['confidence'], number> = { none: 0, low: 1, medium: 2, high: 3, verified: 4 };
const CONF_LABEL: Record<FollowLead['confidence'], string> = { verified: 'Doğrulanmış', high: 'Yüksek', medium: 'Orta', low: 'Düşük', none: 'Yok' };
const LIMITS = [100, 250, 500];

export function FollowerRadarPanel() {
  const qc = useQueryClient();
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [limit, setLimit] = useState(100);
  const [deep, setDeep] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  // Filtreler (ekrandaki tablo ve indirme aynı süzgeci kullanır)
  const [showAll, setShowAll] = useState(false);
  const [hasPhone, setHasPhone] = useState(false);
  const [emailType, setEmailType] = useState<'all' | 'b2b' | 'b2c'>('all');
  const [minConf, setMinConf] = useState<'none' | 'medium' | 'high'>('none');
  const [text, setText] = useState('');
  const [sort, setSort] = useState<'confidence' | 'followers' | 'email'>('confidence');

  const scans = useQuery({
    queryKey: ['radar-follower-scans'],
    queryFn: () => api.get('/ad-radar/followers/scans').then((r) => r.data as FollowScanRow[]),
  });

  const current = useQuery({
    queryKey: ['radar-follower-scan', openId],
    enabled: !!openId,
    queryFn: () => api.get(`/ad-radar/followers/scans/${openId}`).then((r) => r.data as FollowScan),
    refetchInterval: (query) => (query.state.data?.status === 'RUNNING' ? 3000 : false),
  });

  const start = useMutation({
    mutationFn: () =>
      api.post('/ad-radar/followers/scans', { username: username.trim(), name: name.trim() || undefined, limit, deep }).then((r) => r.data as FollowScanRow),
    onSuccess: (s) => {
      setOpenId(s.id);
      qc.invalidateQueries({ queryKey: ['radar-follower-scans'] });
      qc.invalidateQueries({ queryKey: ['credits'] });
    },
  });

  const status = current.data?.status;
  useEffect(() => {
    if (status && status !== 'RUNNING') qc.invalidateQueries({ queryKey: ['radar-follower-scans'] });
  }, [status, qc]);

  useEffect(() => {
    if (!openId && scans.data?.length) setOpenId(scans.data[0].id);
  }, [scans.data, openId]);

  const leads = current.data?.followers ?? [];
  const filtered = useMemo(() => {
    const q = text.trim().toLocaleLowerCase('tr');
    const out = leads.filter((l) => {
      if (!showAll && !l.email) return false;
      if (hasPhone && !l.phone) return false;
      if (emailType !== 'all' && l.emailType !== emailType) return false;
      if (minConf !== 'none' && CONF_RANK[l.confidence] < CONF_RANK[minConf]) return false;
      if (q && !l.username.toLocaleLowerCase('tr').includes(q) && !(l.fullName ?? '').toLocaleLowerCase('tr').includes(q)) return false;
      return true;
    });
    return out.sort((a, b) => {
      if (sort === 'followers') return (b.followers ?? 0) - (a.followers ?? 0);
      if (sort === 'email') return (b.email ? 1 : 0) - (a.email ? 1 : 0) || b.confidenceScore - a.confidenceScore;
      return b.confidenceScore - a.confidenceScore || (b.followers ?? 0) - (a.followers ?? 0);
    });
  }, [leads, showAll, hasPhone, emailType, minConf, text, sort]);

  const exportParams = useMemo(() => {
    const p: Record<string, string> = { sort };
    if (showAll) p.includeWithoutEmail = 'true';
    else p.hasEmail = 'true';
    if (hasPhone) p.hasPhone = 'true';
    if (emailType !== 'all') p.emailType = emailType;
    if (minConf !== 'none') p.minConfidence = minConf;
    if (text.trim()) p.usernameContains = text.trim();
    return p;
  }, [showAll, hasPhone, emailType, minConf, text, sort]);

  function download(format: 'csv' | 'xlsx') {
    if (!openId || !current.data) return;
    const slug = current.data.igUsername || 'rakip';
    const date = new Date().toISOString().slice(0, 10);
    downloadFile(`/ad-radar/followers/scans/${openId}/export.${format}`, `reklam-radari-takipci-${slug}-${date}.${format}`, exportParams).catch(() => undefined);
  }

  return (
    <Card>
      <div className="mb-1 flex items-center gap-2">
        <Users className="h-4 w-4 text-brand-600" />
        <h2 className="font-semibold text-slate-900">Rakip Takipçileri</h2>
      </div>
      <p className="mb-4 text-sm text-slate-500">
        Bir rakibin Instagram takipçilerini çeker; her herkese açık profilden e-posta adresi, telefon ve web sitesini bulur.
        Listeyi filtreleyip CSV veya Excel olarak indirin.
      </p>

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (username.trim().length >= 2) start.mutate();
        }}
      >
        <div className="w-52">
          <Input label="Rakip Instagram kullanıcı adı" placeholder="ör. mavi" value={username} onChange={(e) => setUsername(e.target.value)} />
        </div>
        <div className="w-48">
          <Input label="Görünen ad (isteğe bağlı)" placeholder="ör. Mavi Jeans" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-slate-700">Takipçi sayısı</span>
          <select className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm" value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
            {LIMITS.map((n) => (
              <option key={n} value={n}>
                İlk {n}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 pb-2.5 text-sm text-slate-700">
          <input type="checkbox" checked={deep} onChange={(e) => setDeep(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
          Web sitesinden e-posta da bul
        </label>
        <Button type="submit" loading={start.isPending}>
          <Users className="h-4 w-4" /> Takipçileri getir · 5 kredi
        </Button>
      </form>
      <div className="mt-3">
        <ErrorBox error={start.error} />
      </div>

      {(scans.data?.length ?? 0) > 0 && (
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {scans.data!.map((s) => (
            <button
              key={s.id}
              onClick={() => setOpenId(s.id)}
              className={`shrink-0 rounded-lg border px-3 py-2 text-left text-xs ${openId === s.id ? 'border-brand-600 bg-white' : 'border-slate-200 bg-slate-50 hover:bg-white'}`}
            >
              <div className="font-medium text-slate-800">@{s.igUsername}</div>
              <div className="flex items-center gap-1 text-slate-500">
                <Clock className="h-3 w-3" /> {fmtDate(s.createdAt)} ·{' '}
                {s.status === 'DONE' ? `${fmtNum(s.followerCount)} takipçi` : s.status === 'RUNNING' ? 'sürüyor' : 'başarısız'}
              </div>
            </button>
          ))}
        </div>
      )}

      {current.data && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          {current.data.status === 'RUNNING' && (
            <p className="text-sm text-slate-600" role="status">
              {current.data.stage ?? 'Çalışıyor…'}
            </p>
          )}
          {current.data.status === 'FAILED' && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{current.data.error ?? 'Tarama başarısız.'}</p>}

          {current.data.status === 'DONE' && (
            <>
              <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700">@{current.data.igUsername} · {current.data.competitorName}</span>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">{fmtNum(current.data.summary.total)} takipçi</span>
                <span className="rounded-full bg-sky-50 px-3 py-1 text-sky-700">{fmtNum(current.data.summary.email)} e-posta</span>
                <span className="rounded-full bg-violet-50 px-3 py-1 text-violet-700">{fmtNum(current.data.summary.phone)} telefon</span>
                <span className="rounded-full bg-slate-50 px-3 py-1 text-slate-600">{fmtNum(current.data.summary.website)} web sitesi</span>
              </div>

              <div className="mb-3 flex flex-wrap items-end gap-3">
                <label className="flex items-center gap-2 pb-2 text-sm text-slate-700">
                  <input type="checkbox" checked={!showAll} onChange={(e) => setShowAll(!e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
                  Yalnız e-postası olanlar
                </label>
                <label className="flex items-center gap-2 pb-2 text-sm text-slate-700">
                  <input type="checkbox" checked={hasPhone} onChange={(e) => setHasPhone(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
                  Telefonu olanlar
                </label>
                <select className="rounded-lg border border-slate-200 px-2 py-2 text-sm" value={emailType} onChange={(e) => setEmailType(e.target.value as typeof emailType)} aria-label="E-posta tipi">
                  <option value="all">E-posta tipi: Tümü</option>
                  <option value="b2b">Kurumsal (B2B)</option>
                  <option value="b2c">Ücretsiz e-posta (B2C)</option>
                </select>
                <select className="rounded-lg border border-slate-200 px-2 py-2 text-sm" value={minConf} onChange={(e) => setMinConf(e.target.value as typeof minConf)} aria-label="Güven düzeyi">
                  <option value="none">Güven: Tümü</option>
                  <option value="medium">Orta ve üzeri</option>
                  <option value="high">Yüksek</option>
                </select>
                <select className="rounded-lg border border-slate-200 px-2 py-2 text-sm" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sıralama">
                  <option value="confidence">Güvene göre sırala</option>
                  <option value="followers">Takipçiye göre sırala</option>
                  <option value="email">E-postası olanlar önce</option>
                </select>
                <div className="relative w-48">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    className="w-full rounded-lg border border-slate-200 py-2 pl-8 pr-2 text-sm"
                    placeholder="Kullanıcı ara"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    aria-label="Kullanıcı ara"
                  />
                </div>
              </div>

              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Button type="button" variant="secondary" disabled={!filtered.length} onClick={() => download('csv')}>
                  <Download className="h-4 w-4" /> CSV indir
                </Button>
                <Button type="button" variant="secondary" disabled={!filtered.length} onClick={() => download('xlsx')}>
                  <Download className="h-4 w-4" /> Excel indir
                </Button>
                <span className="text-xs text-slate-500" role="status">
                  {filtered.length ? `${fmtNum(filtered.length)} kayıt listelenecek` : 'Filtreye uyan takipçi yok'}
                </span>
              </div>

              {filtered.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full whitespace-nowrap text-left text-sm">
                    <thead className="border-b border-slate-200 text-slate-700">
                      <tr>
                        <th scope="col" className="p-2">Hesap</th>
                        <th scope="col" className="p-2">Ad Soyad</th>
                        <th scope="col" className="p-2">E-posta</th>
                        <th scope="col" className="p-2">Telefon</th>
                        <th scope="col" className="p-2">Web sitesi</th>
                        <th scope="col" className="p-2">Takipçi</th>
                        <th scope="col" className="p-2">Güven</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {filtered.slice(0, 100).map((l) => (
                        <tr key={l.username}>
                          <th scope="row" className="p-2 font-medium">
                            <a className="text-brand-700 hover:underline" href={l.profileUrl} target="_blank" rel="noreferrer">
                              @{l.username}
                            </a>
                          </th>
                          <td className="p-2">{l.fullName || '—'}</td>
                          <td className="p-2">{l.email || '—'}</td>
                          <td className="p-2">{l.phone || '—'}</td>
                          <td className="p-2">{l.website || '—'}</td>
                          <td className="p-2">{fmtNum(l.followers)}</td>
                          <td className="p-2">{CONF_LABEL[l.confidence]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {filtered.length > 100 && (
                    <p className="mt-2 text-xs text-slate-600">İlk 100 kayıt gösteriliyor; indirilen dosya filtrelenen tüm kayıtları içerir.</p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </Card>
  );
}
