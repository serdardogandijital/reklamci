'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Download } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { TyStore, apiError } from '@/components/trendyol/types';
import { TyReport } from '@/components/trendyol/extra-types';
import { ReportBody } from '@/components/trendyol/ReportBody';

// Baskı: kenar çubuğu ve üst menü gizli, A4, kaydırma kapları serbest
const PRINT_CSS = `
@page { size: A4; margin: 14mm; }
@media print {
  aside, header, .no-print { display: none !important; }
  html, body, .h-screen, main { height: auto !important; overflow: visible !important; background: #fff !important; }
  main { padding: 0 !important; }
  .report-page { max-width: none !important; padding: 0 !important; }
  .report-block { break-inside: avoid; box-shadow: none !important; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

function Report() {
  const params = useSearchParams();
  const stores = useQuery({
    queryKey: ['trendyol-stores'],
    queryFn: () => api.get('/trendyol/stores').then((r) => r.data as TyStore[]),
    enabled: !params.get('store'),
  });
  const storeId = params.get('store') ?? stores.data?.[0]?.id ?? null;
  const report = useQuery({
    queryKey: ['trendyol-report', storeId],
    queryFn: () => api.get(`/trendyol/stores/${storeId}/report`).then((r) => r.data as TyReport),
    enabled: !!storeId,
    staleTime: 10 * 60 * 1000,
  });

  return (
    <div className="report-page mx-auto max-w-4xl">
      <style>{PRINT_CSS}</style>
      <div className="no-print mb-4 flex items-center gap-3">
        <Link href="/trendyol" className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" /> Trendyol</Link>
        <div className="flex-1" />
        <Button size="sm" disabled={!report.data} onClick={() => window.print()}><Download className="h-4 w-4" /> PDF olarak indir</Button>
      </div>
      {report.isLoading && <Spinner />}
      {report.isError && <p role="alert" className="text-sm text-red-700">{apiError(report.error)}</p>}
      {!storeId && !stores.isLoading && <p className="text-sm text-slate-500">Bağlı Trendyol mağazası yok.</p>}
      {report.data && <ReportBody r={report.data} />}
    </div>
  );
}

export default function TrendyolReportPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <Report />
    </Suspense>
  );
}
