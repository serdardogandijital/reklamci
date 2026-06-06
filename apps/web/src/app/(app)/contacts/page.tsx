'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Users, Search, Download, Upload, Tag } from 'lucide-react';
import { api } from '@/lib/api';
import type { Contact } from '@/lib/types';
import { useAppStore } from '@/store/app';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageLoader } from '@/components/ui/Spinner';

function ContactRow({ contact }: { contact: Contact }) {
  return (
    <tr className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-purple-500 text-xs font-bold text-white">
            {contact.username.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="text-sm font-medium text-slate-900">
              @{contact.username}
            </p>
            {contact.name && (
              <p className="text-xs text-slate-500">{contact.name}</p>
            )}
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        <Badge variant="default">{contact.channel}</Badge>
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap gap-1">
          {contact.tags.map((tag) => (
            <Badge key={tag} variant="purple">
              {tag}
            </Badge>
          ))}
        </div>
      </td>
      <td className="px-4 py-3 text-xs text-slate-500">
        {new Date(contact.createdAt).toLocaleDateString('tr-TR')}
      </td>
    </tr>
  );
}

export default function ContactsPage() {
  const { activeAccountId } = useAppStore();
  const [search, setSearch] = useState('');
  const [tag, setTag] = useState('');

  const { data: contacts, isLoading } = useQuery<Contact[]>({
    queryKey: ['contacts', activeAccountId, search, tag],
    queryFn: () =>
      api
        .get('/contacts', {
          params: { accountId: activeAccountId, search: search || undefined, tag: tag || undefined },
        })
        .then((r) => (Array.isArray(r.data) ? r.data : (r.data?.data ?? []))),
    enabled: !!activeAccountId,
  });

  function handleExport() {
    const url = `/api/contacts/export?accountId=${activeAccountId}`;
    window.open(url, '_blank');
  }

  if (isLoading) return <PageLoader />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Contacts</h1>
          <p className="mt-1 text-sm text-slate-500">
            {contacts?.length ?? 0} kontak
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={handleExport} disabled={!activeAccountId}>
            <Download className="h-4 w-4" />
            Dışa Aktar
          </Button>
          <Button variant="secondary" size="sm" disabled>
            <Upload className="h-4 w-4" />
            İçe Aktar
          </Button>
        </div>
      </div>

      {/* Filtreler */}
      <div className="mb-4 flex gap-3">
        <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            className="flex-1 text-sm outline-none placeholder:text-slate-400"
            placeholder="Kullanıcı adı veya isim ara..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
          <Tag className="h-4 w-4 text-slate-400" />
          <input
            className="w-28 text-sm outline-none placeholder:text-slate-400"
            placeholder="Tag filtrele"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
          />
        </div>
      </div>

      {/* Tablo */}
      {!contacts || contacts.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Henüz kontak yok"
          description="DM alan kullanıcılar otomatik olarak burada görünecek."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-100 bg-white shadow-sm">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="px-4 py-3 text-xs font-semibold text-slate-500">
                  Kullanıcı
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-500">
                  Kanal
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-500">
                  Etiketler
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-500">
                  Eklenme
                </th>
              </tr>
            </thead>
            <tbody>
              {contacts.map((c) => (
                <ContactRow key={c.id} contact={c} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
