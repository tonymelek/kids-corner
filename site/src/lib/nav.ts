/** Sections with real content — hide Colour etc. until pages are ready. */

export type NavItem = {
  href: string
  label: string
  mobileLabel: string
  icon: string
  dotColor: string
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
    href: '/quiz',
    label: 'Quiz',
    mobileLabel: 'Quiz',
    icon: '❓',
    dotColor: 'var(--grape)',
  },
  {
    href: '/games',
    label: 'Games',
    mobileLabel: 'Games',
    icon: '🎮',
    dotColor: 'var(--palm)',
  },
]

export function navCurrent(pathname: string, href: string): 'page' | undefined {
  const path =
    pathname.endsWith('/index.html') ? pathname.replace(/\/index\.html$/, '') || '/' : pathname
  if (href === '/') return path === '/' ? 'page' : undefined
  return path === href || path.startsWith(`${href}/`) ? 'page' : undefined
}