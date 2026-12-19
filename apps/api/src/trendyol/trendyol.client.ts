/**
 * Trendyol Entegrasyon API istemcisi (Product v2 + Orders).
 * Müşterinin kendi satıcı anahtarlarıyla çalışır. Sipariş verisinden yalnız
 * toplamlar çıkarılır; müşteri adı/adresi asla saklanmaz.
 */
import axios, { AxiosError } from 'axios';

const GW = 'https://apigw.trendyol.com/integration';
const DAY = 86_400_000;

export interface TyCreds {
  sellerId: string;
  apiKey: string;
  apiSecret: string;
}

export interface TyVariant {
  barcode?: string;
  onSale?: boolean;
  archived?: boolean;
  locked?: boolean;
  blacklisted?: boolean;
  stock?: { quantity?: number };
  price?: { salePrice?: number; listPrice?: number };
  productUrl?: string;
}

export interface TyContent {
  contentId: number;
  productMainId?: string;
  title: string;
  description?: string;
  brand?: { name?: string };
  category?: { id?: number; name?: string };
  images?: Array<{ url: string }>;
  attributes?: Array<{ attributeId: number; attributeName?: string; attributeValueId?: number; attributeValue?: string }>;
  variants?: TyVariant[];
}

export interface TySalesSummary {
  orders: number;
  units: number;
  revenue: number;
  cancelled: number;
  byContent: Record<string, { units: number; revenue: number }>;
}

export class TrendyolApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

function headers(c: TyCreds) {
  return {
    Authorization: 'Basic ' + Buffer.from(`${c.apiKey}:${c.apiSecret}`).toString('base64'),
    'User-Agent': `${c.sellerId} - SelfIntegration`,
  };
}

export async function call<T>(c: TyCreds, method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  try {
    const res = await axios.request<T>({ method, url: GW + path, headers: headers(c), data: body, timeout: 45_000 });
    return res.data;
  } catch (err) {
    const ax = err as AxiosError;
    const status = ax.response?.status;
    if (status === 401 || status === 403) {
      throw new TrendyolApiError('Trendyol anahtarları kabul edilmedi (satıcı no / API key / secret).', status);
    }
    if (status === 429) throw new TrendyolApiError('Trendyol istek sınırı aşıldı, biraz sonra tekrar deneyin.', status);
    throw new TrendyolApiError(`Trendyol isteği başarısız${status ? ` (${status})` : ''}.`, status);
  }
}

/** Onaylı tüm ürünler (sayfalama nextPageToken ile). */
export async function fetchAllProducts(c: TyCreds, max = 5000): Promise<TyContent[]> {
  const out: TyContent[] = [];
  let token: string | undefined;
  do {
    const q = `size=100${token ? `&nextPageToken=${encodeURIComponent(token)}` : ''}`;
    const page = await call<{ content?: TyContent[]; nextPageToken?: string }>(
      c,
      'GET',
      `/product/sellers/${c.sellerId}/products/approved?${q}`,
    );
    out.push(...(page.content ?? []));
    token = page.content?.length ? page.nextPageToken : undefined;
  } while (token && out.length < max);
  return out;
}

/** Bağlantı testi: tek ürün çeker. */
export async function ping(c: TyCreds): Promise<number> {
  const page = await call<{ totalElements?: number }>(c, 'GET', `/product/sellers/${c.sellerId}/products/approved?size=1`);
  return page.totalElements ?? 0;
}

interface TyOrder {
  status?: string;
  packageTotalPrice?: number;
  totalPrice?: number;
  lines?: Array<{ quantity?: number; contentId?: number; price?: number }>;
}

/** [from, to) aralığındaki satış özeti. API en çok 14 günlük pencere verir → parçalanır. */
export async function salesSummary(c: TyCreds, from: number, to: number): Promise<TySalesSummary> {
  const sum: TySalesSummary = { orders: 0, units: 0, revenue: 0, cancelled: 0, byContent: {} };
  for (let start = from; start < to; start += 14 * DAY) {
    const end = Math.min(start + 14 * DAY, to);
    for (let page = 0; page < 200; page++) {
      const res = await call<{ content?: TyOrder[]; totalPages?: number }>(
        c,
        'GET',
        `/order/sellers/${c.sellerId}/orders?startDate=${start}&endDate=${end}&page=${page}&size=200&orderByField=CreatedDate`,
      );
      for (const o of res.content ?? []) {
        if (o.status === 'Cancelled' || o.status === 'UnSupplied') {
          sum.cancelled++;
          continue;
        }
        sum.orders++;
        sum.revenue += o.packageTotalPrice ?? o.totalPrice ?? 0;
        for (const l of o.lines ?? []) {
          const qty = l.quantity ?? 0;
          sum.units += qty;
          const key = String(l.contentId ?? '');
          if (!key) continue;
          const cur = sum.byContent[key] ?? { units: 0, revenue: 0 };
          sum.byContent[key] = { units: cur.units + qty, revenue: cur.revenue + (l.price ?? 0) * qty };
        }
      }
      if (page + 1 >= (res.totalPages ?? 0)) break;
    }
  }
  return { ...sum, revenue: Math.round(sum.revenue * 100) / 100 };
}

/** Başlık/açıklama güncellemesi (kısmi: gönderilmeyen alan korunur). batchRequestId döner. */
export async function updateContent(
  c: TyCreds,
  items: Array<{ contentId: number; title?: string; description?: string }>,
): Promise<string> {
  const res = await call<{ batchRequestId?: string }>(
    c,
    'POST',
    `/product/sellers/${c.sellerId}/products/content-bulk-update`,
    { items },
  );
  if (!res.batchRequestId) throw new TrendyolApiError('Trendyol güncelleme isteğini kabul etmedi.');
  return res.batchRequestId;
}

export async function batchStatus(c: TyCreds, batchId: string) {
  return call<{ status?: string; itemCount?: number; items?: Array<{ status?: string; failureReasons?: string[] }> }>(
    c,
    'GET',
    `/product/sellers/${c.sellerId}/products/batch-requests/${batchId}`,
  );
}
