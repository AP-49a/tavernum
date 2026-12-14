import type { ReactNode } from 'react'
import { Cta } from '@tavernum/ui/components'
import { accountUrl } from '../account-links'

export function AccountCta({ children, plan }: { children?: ReactNode; plan?: string }) {
  const url = new URL(accountUrl('/register'))
  if (plan) url.searchParams.set('plan', plan)
  return <Cta to={url.href} reloadDocument>{children}</Cta>
}
