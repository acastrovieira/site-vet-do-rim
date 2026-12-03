/**
 * @file eletrolitos-state.ts
 * Interruptor único e versionado da Reposição Eletrolítica (HOMOL-001, AC27; plano §2 e §9;
 * `docs/clinical/eletrolitos/09-plano-monitoramento-rollback.md`).
 *
 * Hoje `'blocked'`: o motor devolve `ELE_SUSPENSO` para qualquer entrada e a página segue
 * contida. Passa a `'pilot'` só na Onda D, com o termo assinado (guardrail AC28). Suspender =
 * trocar para `'suspended'` e publicar; rollback fail-closed = reverter o commit de reativação.
 */
export type EletrolitosEstado = 'blocked' | 'pilot' | 'released' | 'suspended'

export const ELETROLITOS_ESTADO: EletrolitosEstado = 'blocked' as EletrolitosEstado

/** Só `pilot` e `released` liberam o cálculo; qualquer outro valor bloqueia (fail-closed). */
export function eletrolitosLiberado(estado: EletrolitosEstado): boolean {
  return estado === 'pilot' || estado === 'released'
}
