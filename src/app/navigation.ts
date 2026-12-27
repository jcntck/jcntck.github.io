import type { ReactNode, ComponentProps } from 'react'
import type { Icon } from '../shared/components/Icon'

export interface HubModule {
  id: string
  label: string
  path: string
  element: ReactNode
  icon?: ComponentProps<typeof Icon>['name']
  home?: { description: string; action: string }
  access?: 'public' | 'signed-in'
}
