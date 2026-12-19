import { askJson } from '../prospect/ai';

export interface QnaQuestion {
  id: string;
  text: string;
  productName?: string;
  waiting: boolean;
}

export interface QnaTheme {
  title: string;
  count: number;
  suggestion: string;
  examples: string[];
}

export interface QnaAnswer {
  questionId: string;
  text: string;
}

const SYSTEM = `Sen bir Trendyol mağazasının müşteri soruları analistisin. Türkçe yazarsın.
Görevlerin:
1) Sorulardaki ORTAK TEMALARI çıkar (ör. "beden tablosu soruluyor", "kaç adet çıkıyor", "kargo süresi"). Her tema için kaç sorunun bu temaya girdiğini, ilanda (başlık/açıklama/görsel/özellik) yapılacak somut bir iyileştirme önerisini ve 1-3 örnek soruyu ver. En çok 8 tema, en sık olandan başla.
2) "CEVAP BEKLİYOR" işaretli sorular için kibar, kısa (en çok 400 karakter) cevap taslağı yaz.
Cevap kuralları:
- Yalnız verilen ürün bilgisine dayan; ölçü, stok, kargo tarihi, garanti gibi bilinmeyen bir şeyi UYDURMA. Bilgi yoksa satıcının dolduracağı yeri köşeli parantezle bırak, ör. "[ölçüyü yazın]".
- Telefon, e-posta, link, başka site/mağaza adı, indirim vaadi yazma.
- "Merhaba," ile başla, en az 10 karakter olsun.
Çıktı JSON: {"themes": [{"title": string, "count": number, "suggestion": string, "examples": string[]}], "answers": [{"questionId": string, "text": string}]}`;

export function buildQnaPrompt(questions: QnaQuestion[], products: Record<string, string>): string {
  const productLines = Object.entries(products).map(([name, info]) => `• ${name}: ${info}`);
  const qLines = questions.map((q) => `[${q.id}]${q.waiting ? ' CEVAP BEKLİYOR' : ''} (${q.productName ?? '-'}) ${q.text.replace(/\s+/g, ' ').slice(0, 500)}`);
  return ['Ürün bilgileri:', ...(productLines.length ? productLines : ['-']), '', 'Sorular:', ...qLines].join('\n');
}

const BANNED = /(https?:\/\/|www\.|@[a-z0-9-]+\.|(\+90|0)\s*5\d{2}\s*\d{3}\s*\d{2}\s*\d{2})/i;

/** AI çıktısını doğrular: yalnız bekleyen sorulara, 10-2000 karakter, iletişim bilgisi yok. */
export function sanitizeQna(
  raw: { themes?: unknown; answers?: unknown },
  waitingIds: Set<string>,
): { themes: QnaTheme[]; answers: QnaAnswer[] } {
  const themes = (Array.isArray(raw.themes) ? raw.themes : [])
    .map((t: Record<string, unknown>) => ({
      title: String(t?.title ?? '').slice(0, 120),
      count: Math.max(0, Math.round(Number(t?.count) || 0)),
      suggestion: String(t?.suggestion ?? '').slice(0, 600),
      examples: (Array.isArray(t?.examples) ? t.examples : []).map(String).slice(0, 3),
    }))
    .filter((t) => t.title && t.suggestion)
    .slice(0, 8);
  const seen = new Set<string>();
  const answers = (Array.isArray(raw.answers) ? raw.answers : [])
    .map((a: Record<string, unknown>) => ({ questionId: String(a?.questionId ?? '').replace(/[[\]]/g, ''), text: String(a?.text ?? '').trim() }))
    .filter((a) => {
      if (!waitingIds.has(a.questionId) || seen.has(a.questionId)) return false;
      if (a.text.length < 10 || a.text.length > 2000 || BANNED.test(a.text)) return false;
      seen.add(a.questionId);
      return true;
    });
  return { themes, answers };
}

/** Taslakta satıcının doldurması gereken [yer tutucu] kaldıysa gönderilmez. */
export function hasPlaceholder(text: string): boolean {
  return /\[[^\]]{1,80}\]/.test(text);
}

export async function analyzeQuestions(questions: QnaQuestion[], products: Record<string, string>) {
  const waitingIds = new Set(questions.filter((q) => q.waiting).map((q) => q.id));
  const out = await askJson<{ themes?: unknown; answers?: unknown }>(SYSTEM, buildQnaPrompt(questions, products), 6000);
  return sanitizeQna(out, waitingIds);
}
