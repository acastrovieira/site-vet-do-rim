// Rótulo da espécie do paciente (`pets.especie`), num lugar só (REL-FIX-050, B-47). O valor gravado
// é sem acento e em minúsculas ("suino", "reptil"); `curto` é o texto das telas de leitura do `/lab`
// (lista de pacientes, fichas do paciente e do tutor, tela de laudos, aviso do lançamento manual) e
// `completo` é o da lista do formulário de cadastro. Módulo puro, sem dependência e sem diretiva:
// entra no grafo do servidor e do cliente. Só devolve texto. A exportação do `/lab` usa o rótulo
// só no arquivo (REL-FIX-062), único uso fora do `/lab`; gravar dado e escolher referência clínica
// seguem com o valor cru.
// Os nove valores, nesta ordem, são os de `ESPECIES` em src/app/api/pets/route.ts e
// src/app/api/pets/[id]/route.ts e os da função SQL private.pet_payload_especie
// (supabase/migrations/20261202120300_iter003_tutores_pets_write_rpc.sql); mudou a lista, muda
// junto aqui, em tests/unit/especie-paciente.test.ts e no guardrail
// tests/unit/guardrails/especie-paciente.test.ts.

export type EspeciePaciente = 'canino' | 'felino' | 'equino' | 'bovino' | 'suino' | 'ave' | 'roedor' | 'reptil' | 'outro'

export const ESPECIE_PACIENTE_ROTULOS: Readonly<Record<EspeciePaciente, { curto: string; completo: string }>> = {
  canino: { curto: 'Cão', completo: 'Cão' },
  felino: { curto: 'Gato', completo: 'Gato' },
  equino: { curto: 'Equino', completo: 'Equino (Cavalo)' },
  bovino: { curto: 'Bovino', completo: 'Bovino (Boi/Vaca)' },
  suino: { curto: 'Suíno', completo: 'Suíno (Porco)' },
  ave: { curto: 'Ave', completo: 'Ave' },
  roedor: { curto: 'Roedor', completo: 'Roedor' },
  reptil: { curto: 'Réptil', completo: 'Réptil' },
  outro: { curto: 'Outro', completo: 'Outro' },
}

/** Opções do `<select>` do cadastro, na ordem do mapa: `value` é o valor gravado, `label` o completo. */
export const ESPECIES_PACIENTE: ReadonlyArray<{ value: EspeciePaciente; label: string }> = (
  Object.keys(ESPECIE_PACIENTE_ROTULOS) as EspeciePaciente[]
).map((value) => ({ value, label: ESPECIE_PACIENTE_ROTULOS[value].completo }))

/**
 * Rótulo curto da espécie. Valor fora dos nove sai como veio, só com a primeira letra do texto em
 * maiúscula (sem trim; "cão" sai "Cão", como saía com o capitalize do CSS); ausente, vazio ou só
 * espaços sai "—". A consulta usa Object.hasOwn porque o valor vem do banco como string
 * ('constructor' não pode achar membro herdado).
 */
export function especieLabel(valor: string | null | undefined): string {
  if (typeof valor !== 'string' || valor.trim() === '') return '—'
  if (Object.hasOwn(ESPECIE_PACIENTE_ROTULOS, valor)) {
    return ESPECIE_PACIENTE_ROTULOS[valor as EspeciePaciente].curto
  }
  return valor.charAt(0).toLocaleUpperCase('pt-BR') + valor.slice(1)
}
