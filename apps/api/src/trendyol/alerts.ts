/**
 * Fiyat/stok uyarıları — saf fonksiyon, senkronlanmış ürün verisinden ücretsiz hesaplanır.
 */
export const LOW_STOCK = 5;
export const PRICE_WINDOW_DAYS = 7;
const DAY = 86_400_000;
const LIST_LIMIT = 20;

export interface AlertProduct {
  id: string;
  contentId: string;
  title: string;
  quantity: number;
  onSale: boolean;
  salePrice: number | null;
  prevSalePrice: number | null;
  priceChangedAt: Date | null;
}

export interface PriceAlert {
  id: string;
  contentId: string;
  title: string;
  before: number;
  after: number;
  changePct: number;
  changedAt: Date;
}

export interface StockAlert {
  id: string;
  contentId: string;
  title: string;
  quantity: number;
}

export interface StoreAlerts {
  outOfStock: { count: number; items: StockAlert[] };
  lowStock: { count: number; items: StockAlert[] };
  priceChanged: { count: number; items: PriceAlert[] };
}

const pick = (p: AlertProduct): StockAlert => ({ id: p.id, contentId: p.contentId, title: p.title, quantity: p.quantity });

export function computeAlerts(products: AlertProduct[], now = Date.now()): StoreAlerts {
  const live = products.filter((p) => p.onSale);
  const out = live.filter((p) => p.quantity <= 0);
  const low = live.filter((p) => p.quantity > 0 && p.quantity < LOW_STOCK).sort((a, b) => a.quantity - b.quantity);
  const moved = products
    .filter((p) => p.prevSalePrice != null && p.salePrice != null && p.priceChangedAt && now - p.priceChangedAt.getTime() <= PRICE_WINDOW_DAYS * DAY)
    .map((p) => {
      const before = p.prevSalePrice as number;
      const after = p.salePrice as number;
      return {
        id: p.id,
        contentId: p.contentId,
        title: p.title,
        before,
        after,
        changePct: before ? Math.round(((after - before) / before) * 1000) / 10 : 0,
        changedAt: p.priceChangedAt as Date,
      };
    })
    .filter((p) => p.before !== p.after)
    .sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));
  return {
    outOfStock: { count: out.length, items: out.slice(0, LIST_LIMIT).map(pick) },
    lowStock: { count: low.length, items: low.slice(0, LIST_LIMIT).map(pick) },
    priceChanged: { count: moved.length, items: moved.slice(0, LIST_LIMIT) },
  };
}
