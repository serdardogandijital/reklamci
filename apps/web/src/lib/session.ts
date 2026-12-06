export const SESSION_TOKEN_KEY = 'reklamci_token';
export const SESSION_EXPIRED_MESSAGE = 'Oturumun sona erdi. Devam etmek için tekrar giriş yap.';

export function loginPath(location: Location, expired = false) {
  const params = new URLSearchParams({
    returnTo: location.pathname + location.search + location.hash,
  });
  if (expired) params.set('reason', 'session-expired');
  return `/login?${params}`;
}

export function postLoginPath(location: Location) {
  const returnTo = new URLSearchParams(location.search).get('returnTo');
  if (!returnTo?.startsWith('/') || returnTo.startsWith('//') || returnTo.includes('\\')) {
    return '/dashboard';
  }

  try {
    const destination = new URL(returnTo, location.origin);
    if (
      destination.origin === location.origin &&
      !destination.pathname.startsWith('//') &&
      !/^\/(login|signup)\/?$/.test(destination.pathname)
    ) {
      return destination.pathname + destination.search + destination.hash;
    }
  } catch {
    return '/dashboard';
  }

  return '/dashboard';
}
