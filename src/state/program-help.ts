// "Hilfe: So baust du ein Programm" / "… einen Akzeptor" opens by itself only the first time
// (owner feedback, ADR-044): once it was shown open, it starts folded. Stored per profile like
// "Einführung gesehen"; "Lernpfad zurücksetzen" shows it again.
import { readFlag, writeFlag } from '../platform/preferences'

export const PROGRAM_HELP_FLAGS = {
  program: 'program-help-seen',
  acceptor: 'acceptor-help-seen',
} as const

export type ProgramHelpKind = keyof typeof PROGRAM_HELP_FLAGS

export function programHelpSeen(kind: ProgramHelpKind): boolean {
  return readFlag(PROGRAM_HELP_FLAGS[kind])
}

export function markProgramHelpSeen(kind: ProgramHelpKind): void {
  if (!programHelpSeen(kind)) writeFlag(PROGRAM_HELP_FLAGS[kind], true)
}

/** "Lernpfad zurücksetzen": both helps open by themselves again. */
export function resetProgramHelpSeen(): void {
  for (const name of Object.values(PROGRAM_HELP_FLAGS)) writeFlag(name, false)
}
