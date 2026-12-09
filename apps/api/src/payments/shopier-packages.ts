/** Kredi paketleri: SHOPIER_PAKETLER="urunId:kredi:fiyatTL,urunId:kredi:fiyatTL" (Shopier ürün numarası). */
export interface CreditPackage {
  productId: string;
  credits: number;
  price: number;
  url: string;
}

export function creditPackages(raw = process.env.SHOPIER_PAKETLER ?? ''): CreditPackage[] {
  return raw
    .split(',')
    .map((s) => s.trim().split(':'))
    .filter(([id, kredi]) => /^\d+$/.test(id ?? '') && Number(kredi) > 0)
    .map(([id, kredi, fiyat]) => ({
      productId: id,
      credits: Math.trunc(Number(kredi)),
      price: Number(fiyat) || 0,
      url: `https://www.shopier.com/${id}`,
    }));
}
