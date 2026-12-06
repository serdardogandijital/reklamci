'use client';

import { Card } from '@/components/ui/Card';
import { IgReport, num, typeLabel } from './types';

export function PostsTable({ report }: { report: IgReport }) {
  const posts = [...report.posts].sort((a, b) => b.reach - a.reach);
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-baseline gap-3">
        <h3 className="flex-1 font-semibold text-slate-900">Son gönderiler (erişime göre)</h3>
        {report.byType.map((t) => (
          <span key={t.type} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
            {typeLabel[t.type] ?? t.type}: {t.count} adet · ort. erişim {num(t.avgReach)} · etkileşim %{t.avgEngagementRate}
          </span>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="text-xs text-slate-500">
              <th className="pb-2 text-left font-medium">Gönderi</th>
              <th className="pb-2 pr-3 text-right font-medium">Erişim</th>
              <th className="pb-2 pr-3 text-right font-medium">İzlenme</th>
              <th className="pb-2 pr-3 text-right font-medium">Kaydetme</th>
              <th className="pb-2 pr-3 text-right font-medium">Paylaşım</th>
              <th className="pb-2 pr-3 text-right font-medium">Yorum</th>
              <th className="pb-2 text-right font-medium">Etkileşim</th>
            </tr>
          </thead>
          <tbody>
            {posts.map((p) => (
              <tr key={p.id} className="border-t border-slate-100">
                <td className="py-2 pr-3">
                  <a href={p.permalink ?? '#'} target="_blank" rel="noreferrer" className="flex items-center gap-3">
                    {p.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.thumbnail} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded object-cover" />
                    ) : (
                      <span className="h-10 w-10 shrink-0 rounded bg-slate-100" />
                    )}
                    <span className="min-w-0">
                      <span className="block max-w-xs truncate text-slate-900">{p.caption || '(açıklama yok)'}</span>
                      <span className="text-xs text-slate-400">{typeLabel[p.type] ?? p.type} · {p.timestamp.slice(0, 10)}</span>
                    </span>
                  </a>
                </td>
                <td className="py-2 pr-3 text-right font-medium">{num(p.reach)}</td>
                <td className="py-2 pr-3 text-right">{p.views ? num(p.views) : '—'}</td>
                <td className="py-2 pr-3 text-right">{num(p.saves)}</td>
                <td className="py-2 pr-3 text-right">{num(p.shares)}</td>
                <td className="py-2 pr-3 text-right">{num(p.comments)}</td>
                <td className="py-2 text-right">%{p.engagementRate}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
