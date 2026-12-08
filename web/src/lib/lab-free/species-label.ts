// Rótulo de exibição da espécie na planilha pública (Lab Free), REL-FIX-054 (B-110). O valor salvo no
// navegador continua "Canino"/"Felino" (sem migrar dado); só o texto mostrado na lista, no painel, no
// cadastro e no PDF vira "Cão"/"Gato". Nunca usar antes de salvar. Separado do módulo do `/lab`
// (src/lib/lab/especie-paciente.ts): a lista do Lab Free tem outros valores (Ovino, Caprino).
// Sem import e sem diretiva; Object.hasOwn para que nome de membro herdado volte como texto.
const ROTULO_DE_EXIBICAO: Readonly<Record<string, string>> = {
  Canino: 'Cão',
  Felino: 'Gato',
}

export function freeSpeciesLabel(species: string): string {
  return Object.hasOwn(ROTULO_DE_EXIBICAO, species) ? ROTULO_DE_EXIBICAO[species] : species
}
