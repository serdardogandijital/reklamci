/** ADMIN_EMAILS (virgüllü) listesindeki kullanıcılar yöneticidir. */
export function isAdmin(email: string | undefined): boolean {
  const list = (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return !!email && list.includes(email.toLowerCase());
}
