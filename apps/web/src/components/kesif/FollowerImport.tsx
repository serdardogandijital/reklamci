'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { api } from '@/lib/api';
import { useAppStore } from '@/store/app';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { followerCsv, readFollowerFiles, type FollowerContact } from './follower-files';
import { errMsg } from './shared';

type LookupRow =
  | { username: string; status: 'found'; contact: FollowerContact }
  | { username: string; status: 'unavailable' }
  | { username: string; status: 'retry'; error: string };

const BATCH_SIZE = 12;

export function FollowerImport() {
  const accountId = useAppStore((s) => s.activeAccountId);
  const accounts = useAppStore((s) => s.accounts);
  const [total, setTotal] = useState(0);
  const [pending, setPending] = useState<string[]>([]);
  const [contacts, setContacts] = useState<FollowerContact[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');

  async function selectFiles(files: File[]) {
    setTotal(0);
    setPending([]);
    setContacts([]);
    setError('');
    if (!files.length) return;

    setLoadingFiles(true);
    try {
      const usernames = await readFollowerFiles(files);
      setTotal(usernames.length);
      setPending(usernames);
    } catch (error) {
      setError(errMsg(error));
    } finally {
      setLoadingFiles(false);
    }
  }

  async function scan() {
    if (scanning || !pending.length) return;
    setScanning(true);
    setError('');
    const remaining = pending.slice();
    try {
      for (let offset = 0; offset < remaining.length; offset += BATCH_SIZE) {
        const usernames = remaining.slice(offset, offset + BATCH_SIZE);
        const { data: rows } = await api.post<LookupRow[]>('/prospect/follower-contacts', { accountId, usernames });
        const found = rows.flatMap((row) => row.status === 'found' ? [row.contact] : []);
        const retries = rows.filter((row) => row.status === 'retry');
        const rest = remaining.slice(offset + BATCH_SIZE);
        if (found.length) setContacts((current) => [...current, ...found]);
        setPending([...retries.map((row) => row.username), ...rest]);
        if (retries.length) {
          throw new Error(retries[0].error);
        }
      }
    } catch (error) {
      setError(errMsg(error));
    } finally {
      setScanning(false);
    }
  }

  function download() {
    const blob = new Blob([followerCsv(contacts)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'instagram-takipci-iletisimleri.csv';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const checked = total - pending.length;
  const emailCount = contacts.filter((p) => p.publicEmail).length;
  const phoneCount = contacts.filter((p) => p.publicPhone).length;

  return (
    <Card>
      <h2 className="mb-1 font-semibold text-slate-900">Takipçi listesinden iletişim bul</h2>
      <p className="mb-4 text-sm text-slate-600">
        Instagram’dan aldığınız JSON takipçi dosyalarını yükleyin. Meta üzerinden erişilebilen profesyonel profillerin
        görünen adını ve biyografisinde yayımladığı e-posta ile telefonu CSV olarak indirin.
      </p>
      <Input
        id="instagram-follower-files"
        label="Instagram takipçi dosyaları"
        type="file"
        accept=".json,application/json"
        multiple
        aria-describedby="instagram-follower-files-help"
        className="w-full max-w-md file:mr-3 file:cursor-pointer file:rounded file:border-0 file:bg-slate-100 file:px-2 file:py-1 file:font-medium file:text-slate-700"
        disabled={loadingFiles || scanning}
        onChange={(event) => void selectFiles(Array.from(event.currentTarget.files ?? []))}
      />
      <p id="instagram-follower-files-help" className="mt-1 text-xs text-slate-600">
        Arşivi açıp followers_1.json, followers_2.json gibi dosyaları seçin. Toplam en fazla 25 MB.
      </p>
      <p role="status" className="mt-3 text-sm text-slate-700">
        {loadingFiles && 'Dosyalar okunuyor…'}
        {total > 0 && `${checked.toLocaleString('tr-TR')} / ${total.toLocaleString('tr-TR')} hesap kontrol edildi · ${contacts.length} profesyonel profil · ${emailCount} e-posta · ${phoneCount} telefon`}
      </p>
      {error && <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" loading={scanning} disabled={!pending.length || !accounts.length} onClick={() => void scan()}>
          {scanning ? 'Profiller sorgulanıyor' : checked ? 'Taramaya devam et' : 'Profilleri sorgula'}
        </Button>
        <Button type="button" variant="secondary" disabled={!contacts.length} onClick={download}>
          <Download aria-hidden="true" className="h-4 w-4" /> CSV indir
        </Button>
      </div>
      {contacts.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <caption className="sr-only">Bulunan ilk 10 profesyonel profil</caption>
            <thead className="border-b border-slate-200 text-slate-700">
              <tr>
                <th scope="col" className="p-2">Hesap</th>
                <th scope="col" className="p-2">Görünen ad</th>
                <th scope="col" className="p-2">E-posta</th>
                <th scope="col" className="p-2">Telefon</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {contacts.slice(0, 10).map((profile) => (
                <tr key={profile.username}>
                  <th scope="row" className="p-2 font-medium">@{profile.username}</th>
                  <td className="p-2">{profile.name || '—'}</td>
                  <td className="p-2">{profile.publicEmail || '—'}</td>
                  <td className="p-2">{profile.publicPhone || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {contacts.length > 10 && <p className="mt-2 text-xs text-slate-600">İlk 10 profil gösteriliyor. CSV tüm sonuçları içerir.</p>}
        </div>
      )}
    </Card>
  );
}
