export interface FollowerContact {
  username: string;
  name: string | null;
  publicEmail: string | null;
  publicPhone: string | null;
  website: string | null;
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function username(value: unknown) {
  if (typeof value !== 'string') return undefined;
  const name = value.trim().toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(name) ? name : undefined;
}

export async function readFollowerFiles(files: File[]) {
  if (files.reduce((size, file) => size + file.size, 0) > 25 * 1024 * 1024) {
    throw new Error('Dosyaların toplam boyutu en çok 25 MB olabilir.');
  }

  const usernames = new Set<string>();
  for (const file of files) {
    if (!/^followers(?:_\d+)?\.json$/i.test(file.name)) {
      throw new Error('Instagram arşivindeki followers.json veya followers_1.json gibi takipçi dosyalarını seçin.');
    }

    let data: unknown;
    try {
      data = JSON.parse((await file.text()).replace(/^\uFEFF/, ''));
    } catch {
      throw new Error(`${file.name} okunamadı. Instagram’dan JSON biçiminde aldığınız dosyayı seçin.`);
    }
    const entries = Array.isArray(data) ? data : record(data).relationships_followers;
    if (!Array.isArray(entries)) throw new Error(`${file.name} geçerli bir Instagram takipçi listesi değil.`);

    for (const item of entries) {
      const entry = record(item);
      if (!Array.isArray(entry.string_list_data)) continue;
      for (const item of entry.string_list_data) {
        const link = record(item);
        const href = typeof link.href === 'string'
          ? /^https:\/\/(?:www\.)?instagram\.com\/(?:_u\/)?([a-z0-9._]+)\/?(?:[?#].*)?$/i.exec(link.href)
          : null;
        const name = username(link.value) ?? username(href?.[1]) ?? username(entry.title);
        if (name) usernames.add(name);
      }
    }
  }
  if (!usernames.size) throw new Error('Dosyalarda işlenebilecek kullanıcı adı bulunamadı.');
  return [...usernames];
}

function cell(value: string | null) {
  const content = value ?? '';
  const safe = /^[\s\uFEFF]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(content) ? `'${content}` : content;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function followerCsv(contacts: FollowerContact[]) {
  const rows = [
    ['Instagram kullanıcı adı', 'Görünen ad', 'E-posta', 'Telefon', 'Web sitesi'],
    ...contacts.map((p) => [p.username, p.name, p.publicEmail, p.publicPhone, p.website]),
  ];
  return '\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n';
}
