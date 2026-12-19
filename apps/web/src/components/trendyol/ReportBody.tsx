import { TyReport } from './extra-types';
import { tl } from './types';

const d = (s: string | null) => (s ? new Date(s).toLocaleDateString('tr-TR') : '—');

function Delta({ v }: { v: number | null | undefined }) {
  if (v === null || v === undefined) return <span className="text-slate-400">—</span>;
  return <span className={v >= 0 ? 'font-semibold text-green-700' : 'font-semibold text-red-700'}>{v >= 0 ? '+' : ''}{v}%</span>;
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="report-block mb-5 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="mb-3 text-base font-semibold text-slate-900">{title}</h2>
      {children}
    </section>
  );
}

const typeLabel: Record<string, string> = { CONTENT: 'Başlık/açıklama', ATTRIBUTES: 'Özellikler', IMAGES: 'Görseller' };
const statusLabel: Record<string, string> = { SENT: 'Trendyol onayında', APPLIED: 'Yayında' };

function SalesTable({ r }: { r: TyReport }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs text-slate-500"><th className="py-2">Dönem</th><th>Sipariş</th><th>Satılan adet</th><th>Ciro</th></tr>
      </thead>
      <tbody>
        {r.impact.windows.map((w) => (
          <tr key={w.days} className="border-t border-slate-100">
            <td className="py-2 font-medium">Önceki / sonraki {w.days} gün</td>
            {w.ready && w.before && w.after ? (
              <>
                <td>{w.before.orders} → {w.after.orders} <Delta v={w.change?.orders} /></td>
                <td>{w.before.units} → {w.after.units} <Delta v={w.change?.units} /></td>
                <td>{tl(w.before.revenue)} → {tl(w.after.revenue)} <Delta v={w.change?.revenue} /></td>
              </>
            ) : (
              <td colSpan={3} className="text-slate-400">{d(w.readyAt ?? null)} tarihinde hazır olacak</td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Müşteri raporu gövdesi — ekranda ve A4 baskıda aynı. */
export function ReportBody({ r }: { r: TyReport }) {
  const q = r.impact.quality;
  return (
    <article>
      <div className="report-block mb-5 border-b border-slate-200 pb-4">
        <p className="text-xs uppercase tracking-wide text-indigo-600">reklamci.ai · Trendyol etki raporu</p>
        <h1 className="text-2xl font-bold text-slate-900">{r.store.name}</h1>
        <p className="text-sm text-slate-500">Satıcı no {r.store.sellerId} · Bağlanma: {d(r.store.connectedAt)} · Rapor tarihi: {d(r.generatedAt)}</p>
      </div>

      <Block title="Satışlar: bağlanmadan önce ve sonra">
        <SalesTable r={r} />
        <p className="mt-3 text-xs text-slate-400">Trendyol sipariş verisinden; iptal ve tedarik edilemeyen siparişler hariç. {r.impact.unavailable.join(', ')} verileri Trendyol API'sinde yok.</p>
      </Block>

      <Block title="İlan kalitesi">
        {q ? (
          <div className="grid grid-cols-2 gap-4 text-center">
            <div><p className="text-xs text-slate-500">Ortalama ilan puanı</p><p className="text-xl font-semibold">{q.scoreBefore} → {q.scoreNow} <span className="text-sm">/ 100</span></p></div>
            <div><p className="text-xs text-slate-500">Ürün başına görsel</p><p className="text-xl font-semibold">{q.imagesBefore} → {q.imagesNow}</p></div>
          </div>
        ) : <p className="text-sm text-slate-500">Başlangıç ölçümü yok.</p>}
      </Block>

      <Block title={`Uygulanan iyileştirmeler (${r.improvements.length})`}>
        {r.improvements.length === 0 ? <p className="text-sm text-slate-500">Henüz yayınlanan iyileştirme yok.</p> : (
          <table className="w-full text-xs">
            <thead><tr className="text-left text-slate-500"><th className="py-1">Tarih</th><th>Ürün</th><th>Tür</th><th>Ne yapıldı</th><th>Durum</th></tr></thead>
            <tbody>
              {r.improvements.map((i) => (
                <tr key={i.id} className="border-t border-slate-100 align-top">
                  <td className="py-1 pr-2 whitespace-nowrap">{d(i.appliedAt)}</td>
                  <td className="pr-2">{i.product}</td>
                  <td className="pr-2 whitespace-nowrap">{typeLabel[i.type] ?? i.type}</td>
                  <td className="pr-2">{i.summary}</td>
                  <td className="whitespace-nowrap">{statusLabel[i.status] ?? i.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {r.answersSent > 0 && <p className="mt-3 text-sm text-slate-600">Ayrıca {r.answersSent} müşteri sorusu cevaplandı.</p>}
      </Block>
    </article>
  );
}
