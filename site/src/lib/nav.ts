/** Sections with real content — hide Colour etc. until pages are ready. */

export type NavItem = {
  href: string
  label: string
  mobileLabel: string
  icon: string
  dotColor: string
}

/** About & contact — hero subnav + mobile drawer */
export const infoNav: NavItem[] = [
  {
    href: '/about',
    label: 'About',
    mobileLabel: 'About',
    icon: '✨',
    dotColor: 'var(--grape)',
  },
  {
    href: '/contact',
    label: 'Contact',
    mobileLabel: 'Contact',
    icon: '💌',
    dotColor: 'var(--berry)',
  },
]

export const headerInfoNav: NavItem[] = infoNav

export const privacyNav: NavItem = {
  href: '/privacy',
  label: 'Privacy',
  mobileLabel: 'Privacy',
  icon: '🛡️',
  dotColor: 'var(--nile-deep)',
}

export const primaryNav: NavItem[] = [
  {
    href: '/watch',
    label: 'Watch',
    mobileLabel: 'Watch',
    icon: '▶️',
    dotColor: 'var(--nile-deep)',
  },
  {
    href: '/lessons',
    label: 'Lessons',
    mobileLabel: 'Lessons',
    icon: '📖',
    dotColor: 'var(--sun)',
  },
  {
    href: '/games',
    label: 'Games',
    mobileLabel: 'Games',
    icon: '🎮',
    dotColor: 'var(--palm)',
  },
]

function normalizePath(pathname: string): string {
  let path = pathname.endsWith('/index.html')
    ? pathname.replace(/\/index\.html$/, '') || '/'
    : pathname
  if (path.endsWith('.html')) path = path.slice(0, -5)
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1)
  return path
}

export function navCurrent(pathname: string, href: string): 'page' | undefined {
  const path = normalizePath(pathname)
  if (href === '/') return path === '/' ? 'page' : undefined
  if (href === '/about') return path === '/about' ? 'page' : undefined
  return path === href || path.startsWith(`${href}/`) ? 'page' : undefined
}

export function isInfoPage(pathname: string): boolean {
  const path = normalizePath(pathname)
  return (
    path === '/about' ||
    path.startsWith('/about/') ||
    path === '/contact' ||
    path === '/privacy'
  )
}
