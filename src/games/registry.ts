import { bruteForceProgram } from './bruteforce'
import { dataCrackProgram } from './datacrack'
import { hackConnectProgram } from './hackconnect'
import { casinoFingerprintProgram } from './casinofingerprint'
import { voltLabProgram } from './voltlab'
import { cayoPericoProgram } from './cayoperico'
import type { ProgramDefinition } from './types'

export const programs: readonly ProgramDefinition[] = [
  hackConnectProgram,
  bruteForceProgram,
  dataCrackProgram,
  casinoFingerprintProgram,
  voltLabProgram,
  cayoPericoProgram,
]

export function findProgram(programId: string | null) {
  return programs.find((program) => program.id === programId)
}
