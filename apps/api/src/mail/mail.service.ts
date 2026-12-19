import { Injectable, Logger } from '@nestjs/common';

export interface MailInput {
  to: string;
  subject: string;
  html: string;
}

export interface MailResult {
  sent: boolean;
  reason?: string;
}

/**
 * E-posta gönderimi (Resend HTTP API). RESEND_API_KEY yoksa gönderim yapılmaz,
 * { sent: false } döner — çağıran taraf buna göre alternatif yol sunar
 * (ör. yöneticinin oluşturduğu şifre sıfırlama bağlantısı).
 * Env: RESEND_API_KEY, MAIL_FROM (ör. "reklamci.ai <bildirim@reklamci.ai>")
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  get enabled(): boolean {
    return Boolean(process.env.RESEND_API_KEY);
  }

  async send(input: MailInput): Promise<MailResult> {
    const key = process.env.RESEND_API_KEY;
    if (!key) return { sent: false, reason: 'RESEND_API_KEY tanımlı değil' };
    const from = process.env.MAIL_FROM || 'reklamci.ai <bildirim@reklamci.ai>';
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [input.to], subject: input.subject, html: input.html }),
      });
      if (!res.ok) {
        const reason = `Resend ${res.status}`;
        this.logger.warn(`${reason}: ${input.subject}`);
        return { sent: false, reason };
      }
      return { sent: true };
    } catch (e) {
      const reason = e instanceof Error ? e.message : 'bilinmeyen hata';
      this.logger.warn(`E-posta gönderilemedi: ${reason}`);
      return { sent: false, reason };
    }
  }
}

/** Basit, markalı e-posta gövdesi. Metin parçaları HTML'den kaçırılır. */
export function mailLayout(title: string, paragraphs: string[], cta?: { label: string; url: string }) {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const body = paragraphs.map((p) => `<p style="margin:0 0 14px;line-height:1.55">${esc(p)}</p>`).join('');
  const button = cta
    ? `<p style="margin:22px 0"><a href="${esc(cta.url)}" style="background:#4f46e5;color:#fff;padding:11px 20px;border-radius:8px;text-decoration:none;font-weight:600">${esc(cta.label)}</a></p>`
    : '';
  return `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#0f172a;max-width:560px;margin:0 auto;padding:24px">
<p style="font-size:20px;font-weight:800;margin:0 0 20px">reklamci<span style="color:#4f46e5">.ai</span></p>
<h1 style="font-size:18px;margin:0 0 14px">${esc(title)}</h1>${body}${button}
<p style="margin-top:28px;font-size:12px;color:#64748b">Bu e-posta reklamci.ai hesabınla ilgili olduğu için gönderildi.</p></div>`;
}
