import { lazy } from 'react'
import type { ProgramDefinition } from '../types'
import icon from './assets/icon.svg'

const CayoPerico = lazy(() => import('./CayoPerico').then((module) => ({ default: module.CayoPerico })))

export const cayoPericoProgram = {
  id: 'cayoperico',
  name: 'Print Cloner.exe',
  displayLines: ['Print Cloner', 'exe'],
  icon,
  component: CayoPerico,
} satisfies ProgramDefinition
