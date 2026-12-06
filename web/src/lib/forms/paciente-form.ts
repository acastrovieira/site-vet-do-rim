// Leitura do peso digitado no cadastro de paciente (`/lab/pacientes/novo`).
//
// Por que existe (LAB-FIX-001): o campo era `input type="number"` com `min={0.01}` e
// `step={0.1}`. O navegador conta o passo a partir do mínimo, então só aceitava 0,01, 0,11,
// 0,21… e recusava 4,5 ou 14 ("Digite um valor válido"); no celular, a vírgula ainda dependia
// do teclado. O campo passa a ser de texto com `inputMode="decimal"`, lido aqui.
//
// Regra: vírgula ou ponto como separador decimal (`decimal-input.ts`), no máximo 3 casas
// (quilos e gramas: "4,250" = 4 kg e 250 g) e a mesma faixa da rota e do banco (0,01 a 250 kg).
import { readDecimalInput } from './decimal-input.ts'

export const PESO_PACIENTE = { min: 0.01, max: 250, casas: 3 } as const

export const PESO_PACIENTE_MENSAGENS = {
  formato: 'Peso: use só números, com vírgula ou ponto. Exemplo: 4,5 ou 4.5.',
  casas: 'Peso: use no máximo 3 casas decimais (gramas). Exemplo: 4,250.',
  faixa: 'Peso: informe um valor entre 0,01 e 250 kg.',
} as const

export type PesoPaciente =
  | { kind: 'empty' }
  | { kind: 'invalid'; message: string }
  | { kind: 'value'; value: number }

export function readPesoPaciente(raw: string | null | undefined): PesoPaciente {
  const read = readDecimalInput(raw)
  if (read.kind === 'empty') return { kind: 'empty' }
  if (read.kind === 'invalid') return { kind: 'invalid', message: PESO_PACIENTE_MENSAGENS.formato }

  const fracao = (raw ?? '').trim().split(/[.,]/)[1] ?? ''
  if (fracao.length > PESO_PACIENTE.casas) {
    return { kind: 'invalid', message: PESO_PACIENTE_MENSAGENS.casas }
  }
  if (read.value < PESO_PACIENTE.min || read.value > PESO_PACIENTE.max) {
    return { kind: 'invalid', message: PESO_PACIENTE_MENSAGENS.faixa }
  }
  return { kind: 'value', value: read.value }
}

/** Peso para exibição: vírgula decimal, até 3 casas, sem zeros à direita ("4,25", "4,125"). */
export function formatPesoKg(peso: number): string {
  return peso.toLocaleString('pt-BR', { maximumFractionDigits: PESO_PACIENTE.casas })
}

/**
 * Idade para exibição (LAB-FIX-004): "4 meses", "1 ano", "3 anos e 5 meses"; `null` quando não
 * há nada a mostrar. Parte nula, indefinida ou 0 não aparece (mesmo teste de valor verdadeiro do
 * inline antigo da página do paciente); singular só para 1. Só exibição: valor fora da faixa do
 * cadastro sai como está, sem validar, converter meses em anos nem arredondar.
 */
export function formatIdadePaciente(
  anos: number | null | undefined,
  meses: number | null | undefined,
): string | null {
  const partes: string[] = []
  if (anos) partes.push(`${anos} ${anos === 1 ? 'ano' : 'anos'}`)
  if (meses) partes.push(`${meses} ${meses === 1 ? 'mês' : 'meses'}`)
  return partes.length > 0 ? partes.join(' e ') : null
}

/**
 * Cauda da linha de resumo do pet, o que vem depois da espécie (LAB-FIX-009): raça se houver e
 * idade se houver, cada uma precedida de " · " (" · SRD · 3 anos e 5 meses", " · 1 ano"); cadeia
 * vazia quando não há nenhuma das duas. É o único lugar da regra do separador. Existe à parte
 * porque o cartão da ficha do tutor escreve a espécie num `<span className="capitalize">` e a cauda
 * logo depois, sem `capitalize` (raça como foi gravada, "3 anos e 5 meses" em minúsculas).
 * `idade` é o texto de `formatIdadePaciente`; raça nula ou vazia não entra.
 */
export function formatResumoPetDetalhes({ raca, idade }: {
  raca: string | null
  idade: string | null
}): string {
  return `${raca ? ` · ${raca}` : ''}${idade ? ` · ${idade}` : ''}`
}

/**
 * Linha de resumo do pet como texto único (LAB-FIX-004, TEST-LF4-01): espécie, raça se houver e
 * idade se houver, separadas por " · " ("cão · SRD · 4 meses", "gato · 1 ano e 1 mês"). Desde a
 * LAB-FIX-009 é a espécie seguida de `formatResumoPetDetalhes`, com a mesma saída de antes; fica
 * como contrato do texto que o cartão escreve no DOM (o cartão não a chama mais).
 */
export function formatResumoPet({ especie, raca, idade }: {
  especie: string
  raca: string | null
  idade: string | null
}): string {
  return `${especie}${formatResumoPetDetalhes({ raca, idade })}`
}

// Leitura da idade (LAB-FIX-002, CLIN-009). Os campos eram `input type="number"` lidos com
// `raw ? Number(raw) : null`: no Chrome, "1,5" digitado em anos virava 15 (a vírgula some) e
// era gravado sem aviso; "1e1" virava 10, "0x1" virava 1 e "1,5" fora do Chrome virava `NaN`,
// que o `JSON.stringify` do envio transforma em `null`, apagando a idade em silêncio.
//
// Regra, de propósito estrita: espaços nas pontas são ignorados e só dígitos ASCII valem
// (zeros à esquerda valem: "07" = 7). O texto só vira número depois de passar pela regra.
// Nada é arredondado nem convertido: "1,5 ano" não vira "1 ano e 6 meses". Faixas iguais às
// da API (`optionalNumber(..., { integer: true })` em `/api/pets`): anos 0–40, meses 0–11.
export const IDADE_PACIENTE = {
  anos: { min: 0, max: 40 },
  meses: { min: 0, max: 11 },
} as const

// A dica do meio ano só vai quando a entrada tem cara de fração (vírgula ou ponto, REQ-LF2-04):
// para "41" ou "-1" ela não ajuda. É só orientação; "1,5" continua recusado, nada é convertido.
const IDADE_ANOS_REGRA = 'Idade em anos: use só número inteiro, de 0 a 40.'

export const IDADE_PACIENTE_MENSAGENS = {
  anos: IDADE_ANOS_REGRA,
  anosFracao: `${IDADE_ANOS_REGRA} Para 1 ano e meio, informe 1 ano e 6 meses.`,
  meses: 'Idade em meses: use só número inteiro, de 0 a 11.',
} as const

export type IdadePaciente = PesoPaciente

const INTEIRO = /^\d+$/
const CARA_DE_FRACAO = /[.,]/

function readInteiro(
  raw: string | null | undefined,
  min: number,
  max: number,
  message: string,
  fracaoMessage: string = message,
): IdadePaciente {
  const text = (raw ?? '').trim()
  if (text === '') return { kind: 'empty' }
  if (!INTEIRO.test(text)) {
    return { kind: 'invalid', message: CARA_DE_FRACAO.test(text) ? fracaoMessage : message }
  }
  const value = Number(text)
  if (!Number.isSafeInteger(value) || value < min || value > max) return { kind: 'invalid', message }
  return { kind: 'value', value }
}

export function readIdadeAnos(raw: string | null | undefined): IdadePaciente {
  const { min, max } = IDADE_PACIENTE.anos
  return readInteiro(raw, min, max, IDADE_PACIENTE_MENSAGENS.anos, IDADE_PACIENTE_MENSAGENS.anosFracao)
}

export function readIdadeMeses(raw: string | null | undefined): IdadePaciente {
  const { min, max } = IDADE_PACIENTE.meses
  return readInteiro(raw, min, max, IDADE_PACIENTE_MENSAGENS.meses)
}

/** Campos numéricos do cadastro, na ordem da tela (define o primeiro a receber o foco). */
export const CAMPOS_DADOS_FISICOS = ['idade_anos', 'idade_meses', 'peso_atual'] as const
export type CampoDadoFisico = (typeof CAMPOS_DADOS_FISICOS)[number]

export type DadosFisicosPaciente =
  | { ok: true; valores: Record<CampoDadoFisico, number | null> }
  | { ok: false; erros: Partial<Record<CampoDadoFisico, string>>; primeiroInvalido: CampoDadoFisico }

/**
 * Junta as leituras de idade e peso (`readIdadeAnos`, `readIdadeMeses`, `readPesoPaciente`).
 * Válido: valores prontos para o payload (`null` = em branco). Inválido: um erro por campo e o
 * primeiro inválido na ordem da tela; nada deve ser enviado.
 */
export function juntarDadosFisicosPaciente(
  leituras: Record<CampoDadoFisico, IdadePaciente>,
): DadosFisicosPaciente {
  const erros: Partial<Record<CampoDadoFisico, string>> = {}
  const valores = {} as Record<CampoDadoFisico, number | null>
  let primeiroInvalido: CampoDadoFisico | null = null
  for (const campo of CAMPOS_DADOS_FISICOS) {
    const lido = leituras[campo]
    if (lido.kind === 'invalid') {
      erros[campo] = lido.message
      primeiroInvalido ??= campo
    } else {
      valores[campo] = lido.kind === 'value' ? lido.value : null
    }
  }
  return primeiroInvalido ? { ok: false, erros, primeiroInvalido } : { ok: true, valores }
}
