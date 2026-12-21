export type AppRoute =
  | '/'
  | '/about'
  | '/services'
  | '/hairstyles'
  | '/team'
  | '/gallery'
  | '/offers'
  | '/contact'
  | '/queue'
  | '/book'
  | '/login'
  | '/register'
  | '/forgot-password'
  | '/dashboard'
  | '/admin';

export function normalizeRoute(rawPathname: string): AppRoute {
  const p = rawPathname.replace(/\/+$/, '') || '/';
  // Support exact requested Laragon folder spellings seamlessly
  if (p === '/kamal-hair-cutting/admin' || p === '/kamal-haircutting/admin' || p === '/admin') {
    return '/admin';
  }
  if (p === '/kamal-haircutting/login' || p === '/login') {
    return '/login';
  }
  if (p === '/kamal-haircutting/register' || p === '/register') {
    return '/register';
  }
  if (p === '/kamal-haircutting' || p === '/') {
    return '/';
  }
  const stripped = p.startsWith('/kamal-haircutting/') ? p.slice('/kamal-haircutting'.length) : p;
  const known: AppRoute[] = [
    '/about', '/services', '/hairstyles', '/team', '/gallery', '/offers',
    '/contact', '/queue', '/book', '/login', '/register', '/forgot-password',
    '/dashboard', '/admin',
  ];
  return (known.includes(stripped as AppRoute) ? stripped : '/') as AppRoute;
}

export function navigateTo(path: string, replace = false): void {
  if (replace) {
    window.history.replaceState({}, '', path);
  } else {
    window.history.pushState({}, '', path);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
