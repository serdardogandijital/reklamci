'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Sparkles, Plus, Check, ExternalLink } from 'lucide-react';
import { api } from '@/lib/api';
import { useAppStore } from '@/store/app';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { FollowerImport } from './FollowerImport';
import { Avatar, ErrorBox, Textarea, fmtNum, fmtPct, fmtDate, type ProfileSummary } from './shared';

interface DiscoverResult extends ProfileSummary {
  foundVia: string;
  alreadySaved: boolean;
}

interface LookupRow {
  username: string;
  ok: boolean;
  error?: string;
  profile?: ProfileSummary;
}

export function LeadFinder() {
  const qc = useQueryClient();
  const accountId = useAppStore((s) => s.activeAccountId);
  const [listName, setListName] = useState('Genel');
  const [aiQuery, setAiQuery] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [seeds, setSeeds] = useState('');
  const [minF, setMinF] = useState('');
  const [maxF, setMaxF] = useState('');
  const [bioKeyword, setBioKeyword] = useState('');
  const [manual, setManual] = useState('');
  const [saved, setSaved] = useState<Set<string>>(new Set());

  const discover = useMutation({
    mutationFn: () =>
      api
        .post('/prospect/discover', {
          accountId,
          aiQuery,
          hashtags,
          seeds,
          minFollowers: minF || undefined,
          maxFollowers: maxF || undefined,
          bioKeyword,
          limit: 40,
        })
        .then((r) => r.data as { scanned: number; totalMentions: number; results: DiscoverResult[]; warnings: string[] }),
  });

  const lookup = useMutation({
    mutationFn: (p: { usernames: string[]; source: string; sourceDetail?: string }) =>
      api.post('/prospect/lookup', { accountId, listName, ...p }).then((r) => r.data as LookupRow[]),
    onSuccess: (rows) => {
      setSaved((prev) => new Set([...prev, ...rows.filter((r) => r.ok).map((r) => r.username)]));
      qc.invalidateQueries({ queryKey: ['prospects'] });
      qc.invalidateQueries({ queryKey: ['prospect-lists'] });
    },
  });

  const results = discover.data?.results ?? [];

  return (
    <div className="flex flex-col gap-5">
      <FollowerImport />
      <Card>
        <div className="mb-1 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-brand-600" />
          <h2 className="font-semibold text-slate-900">Aday işletme keşfi</h2>
        </div>
        <p className="mb-4 text-sm text-slate-500">
          Herkese açık işletme ve creator hesaplarını bulur, takipçi, etkileşim ve profilde yazan iletişim bilgisiyle listeler.
          Kişisel hesaplar ve takipçi listeleri taranmaz.
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          <Input label="Sektör + şehir (AI önerir, Meta doğrular)" placeholder="Kütahya kuaför" value={aiQuery} onChange={(e) => setAiQuery(e.target.value)} />
          <Input label="Tohum hesaplar (gönderilerinde etiketlediği işletmeler)" placeholder="sankuafor, rakip2" value={seeds} onChange={(e) => setSeeds(e.target.value)} />
          <Input label="Hashtag (7 günde 30 farklı hashtag sınırı)" placeholder="kuaförsalonu" value={hashtags} onChange={(e) => setHashtags(e.target.value)} />
          <Input label="Min. takipçi" inputMode="numeric" value={minF} onChange={(e) => setMinF(e.target.value.replace(/\D/g, ''))} />
          <Input label="Maks. takipçi" inputMode="numeric" value={maxF} onChange={(e) => setMaxF(e.target.value.replace(/\D/g, ''))} />
          <Input label="Bio'da geçsin" placeholder="randevu" value={bioKeyword} onChange={(e) => setBioKeyword(e.target.value)} />
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <Button loading={discover.isPending} onClick={() => discover.mutate()}>
            <Search className="h-4 w-4" /> Keşfet
          </Button>
          {discover.isPending && <span className="text-sm text-slate-500">Adaylar Meta'da tek tek doğrulanıyor, 30-90 sn sürebilir…</span>}
        </div>
        <div className="mt-3">
          <ErrorBox error={discover.error} />
        </div>
      </Card>

      {discover.data && (
        <Card padding="none">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
            <div className="text-sm text-slate-600">
              {discover.data.scanned} aday tarandı · <b className="text-slate-900">{results.length}</b> doğrulanmış işletme
            </div>
            <div className="flex items-center gap-2">
              <input
                className="w-36 rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                value={listName}
                onChange={(e) => setListName(e.target.value)}
                aria-label="Liste adı"
              />
              <Button
                size="sm"
                disabled={!results.length}
                loading={lookup.isPending}
                onClick={() =>
                  lookup.mutate({ usernames: results.filter((r) => !saved.has(r.username)).map((r) => r.username), source: 'discover' })
                }
              >
                <Plus className="h-4 w-4" /> Hepsini listeye ekle
              </Button>
            </div>
          </div>
          {discover.data.warnings.length > 0 && (
            <div className="border-b border-amber-100 bg-amber-50 px-5 py-2 text-xs text-amber-800">{discover.data.warnings.join(' · ')}</div>
          )}
          {results.length === 0 ? (
            <p className="px-5 py-6 text-sm text-slate-500">
              Doğrulanan işletme çıkmadı. Tohum hesap olarak sektördeki birkaç bilinen işletmeyi yazmak en verimli yoldur.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {results.map((r) => (
                <ProfileRow
                  key={r.username}
                  p={r}
                  badge={r.foundVia}
                  saved={saved.has(r.username) || r.alreadySaved}
                  onSave={() => lookup.mutate({ usernames: [r.username], source: 'discover', sourceDetail: r.foundVia })}
                />
              ))}
            </ul>
          )}
        </Card>
      )}

      <Card>
        <h2 className="mb-1 font-semibold text-slate-900">Elimdeki listeyi analiz et</h2>
        <p className="mb-3 text-sm text-slate-500">Kullanıcı adı veya profil linki yapıştır (en fazla 50). Analiz edilip “{listName}” listesine kaydedilir.</p>
        <Textarea rows={4} placeholder={'@hesap1\nhttps://instagram.com/hesap2'} value={manual} onChange={(e) => setManual(e.target.value)} />
        <div className="mt-3 flex items-center gap-3">
          <Button
            loading={lookup.isPending}
            disabled={!manual.trim()}
            onClick={() => lookup.mutate({ usernames: manual.split(/[\s,]+/).filter(Boolean), source: 'manual' })}
          >
            Analiz et ve kaydet
          </Button>
        </div>
        <div className="mt-3">
          <ErrorBox error={lookup.error} />
        </div>
        {lookup.data && (
          <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-100">
            {lookup.data.map((r) =>
              r.ok && r.profile ? (
                <ProfileRow key={r.username} p={r.profile} saved />
              ) : (
                <li key={r.username} className="px-4 py-2 text-sm text-slate-500">
                  @{r.username} — {r.error}
                </li>
              ),
            )}
          </ul>
        )}
      </Card>
    </div>
  );
}

function ProfileRow({ p, badge, saved, onSave }: { p: ProfileSummary; badge?: string; saved?: boolean; onSave?: () => void }) {
  return (
    <li className="flex flex-wrap items-center gap-3 px-5 py-3">
      <Avatar src={p.profilePicUrl} name={p.username} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <a href={`https://instagram.com/${p.username}`} target="_blank" rel="noreferrer" className="font-medium text-slate-900 hover:underline">
            @{p.username}
          </a>
          {p.name && <span className="truncate text-sm text-slate-500">{p.name}</span>}
          {badge && <Badge variant="purple">{badge}</Badge>}
        </div>
        <p className="line-clamp-1 text-xs text-slate-500">{p.bio}</p>
        <p className="text-xs text-slate-600">
          {p.publicPhone && <span className="mr-3">☎ {p.publicPhone}</span>}
          {p.publicEmail && <span className="mr-3">✉ {p.publicEmail}</span>}
          {p.website && (
            <a href={p.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-600 hover:underline">
              web <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-4 text-right text-sm tabular-nums">
        <div>
          <div className="font-semibold">{fmtNum(p.followers)}</div>
          <div className="text-[11px] text-slate-500">takipçi</div>
        </div>
        <div>
          <div className="font-semibold">{fmtPct(p.engagementRate)}</div>
          <div className="text-[11px] text-slate-500">etkileşim</div>
        </div>
        <div>
          <div className="font-semibold">{fmtDate(p.lastPostAt)}</div>
          <div className="text-[11px] text-slate-500">son paylaşım</div>
        </div>
      </div>
      {onSave && (
        <Button size="sm" variant={saved ? 'ghost' : 'secondary'} disabled={saved} onClick={onSave}>
          {saved ? <Check className="h-4 w-4 text-green-600" /> : <Plus className="h-4 w-4" />}
          {saved ? 'Listede' : 'Ekle'}
        </Button>
      )}
    </li>
  );
}
