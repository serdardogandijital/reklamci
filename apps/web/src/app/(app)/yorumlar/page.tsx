'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CornerDownRight, Lock, MessageCircle, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import { useAppStore } from '@/store/app';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';

interface Reply { id: string; text: string; username: string; timestamp: string }
interface Comment { id: string; text: string; username: string; timestamp: string; likes: number; replies: Reply[]; repliedByUs: boolean }
interface Post { id: string; caption: string; permalink: string | null; thumbnail: string | null; timestamp: string; commentsCount: number; comments: Comment[] }

function apiError(e: unknown) {
  const x = e as { response?: { data?: { message?: string } }; message?: string };
  return x?.response?.data?.message ?? x?.message ?? 'Bilinmeyen hata';
}

function CommentRow({ c, accountId, onDone }: { c: Comment; accountId: string; onDone: () => void }) {
  const [open, setOpen] = useState<null | 'public' | 'private'>(null);
  const [text, setText] = useState('');
  const send = useMutation({
    mutationFn: () => api.post(`/comments/${c.id}/reply`, { accountId, text, private: open === 'private' }).then((r) => r.data),
    onSuccess: () => {
      setOpen(null);
      setText('');
      onDone();
    },
  });

  return (
    <li className="border-t border-slate-100 py-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm">
            <b className="text-slate-900">@{c.username}</b> <span className="text-slate-700">{c.text}</span>
          </p>
          <p className="text-xs text-slate-400">{new Date(c.timestamp).toLocaleString('tr-TR')}{c.repliedByUs && ' · yanıtlandı'}</p>
          {c.replies.map((r) => (
            <p key={r.id} className="mt-1 flex gap-1 pl-3 text-sm text-slate-600">
              <CornerDownRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-300" /> <b>@{r.username}</b> {r.text}
            </p>
          ))}
        </div>
        <div className="flex shrink-0 gap-1">
          <Button size="sm" variant="secondary" onClick={() => setOpen(open === 'public' ? null : 'public')}>
            <MessageCircle className="h-3.5 w-3.5" /> Yanıtla
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setOpen(open === 'private' ? null : 'private')} title="Yorumu yapan kişiye DM olarak gider">
            <Lock className="h-3.5 w-3.5" /> Özel yanıt
          </Button>
        </div>
      </div>
      {open && (
        <div className="mt-2 flex gap-2 pl-3">
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            placeholder={open === 'public' ? 'Herkese açık yanıtın…' : `@${c.username} kullanıcısına DM olarak gidecek mesaj…`}
            aria-label={open === 'public' ? 'Herkese açık yanıt' : 'Özel yanıt'}
            className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <Button size="sm" disabled={!text.trim()} loading={send.isPending} onClick={() => send.mutate()}>
            {open === 'public' ? 'Yanıtı gönder' : 'DM gönder'}
          </Button>
        </div>
      )}
      {send.isError && <p role="alert" className="mt-1 pl-3 text-xs text-red-700">{apiError(send.error)}</p>}
      {send.isSuccess && <p className="mt-1 pl-3 text-xs text-green-700">Gönderildi.</p>}
    </li>
  );
}

export default function YorumlarPage() {
  const { activeAccountId } = useAppStore();
  const qc = useQueryClient();
  const posts = useQuery({
    queryKey: ['comments', activeAccountId],
    queryFn: () => api.get('/comments', { params: { accountId: activeAccountId }, timeout: 60_000 }).then((r) => r.data as Post[]),
    enabled: !!activeAccountId,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['comments', activeAccountId] });

  return (
    <div className="mx-auto max-w-4xl p-6">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-slate-900">Yorumlar</h1>
          <p className="text-sm text-slate-500">Son gönderilerindeki yorumları gör; herkese açık ya da özel (DM) yanıt ver.</p>
        </div>
        <Button size="sm" variant="secondary" onClick={refresh} loading={posts.isFetching}>
          <RefreshCw className="h-4 w-4" /> Yenile
        </Button>
      </div>
      {!activeAccountId ? (
        <p className="text-sm text-slate-500">Önce üstten bir Instagram hesabı seç.</p>
      ) : posts.isLoading ? (
        <Spinner />
      ) : posts.isError ? (
        <p role="alert" className="text-sm text-red-700">{apiError(posts.error)}</p>
      ) : !posts.data?.length ? (
        <p className="text-sm text-slate-500">Son gönderilerinde yorum yok.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {posts.data.map((p) => (
            <Card key={p.id}>
              <a href={p.permalink ?? '#'} target="_blank" rel="noreferrer" className="mb-1 flex items-center gap-3">
                {p.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.thumbnail} alt="" width={48} height={48} className="h-12 w-12 rounded object-cover" />
                ) : (
                  <span className="h-12 w-12 rounded bg-slate-100" />
                )}
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-900">{p.caption || '(açıklama yok)'}</span>
                  <span className="text-xs text-slate-400">{new Date(p.timestamp).toLocaleDateString('tr-TR')} · {p.commentsCount} yorum</span>
                </span>
              </a>
              <ul>
                {p.comments.map((c) => <CommentRow key={c.id} c={c} accountId={activeAccountId} onDone={refresh} />)}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
