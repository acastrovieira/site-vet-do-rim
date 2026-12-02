/**
 * Ponto único de importação dos tipos do banco no app (`@/types/database`).
 *
 * ITER-004 (AC10): o `Database` vem de `./database.generated.ts`, GERADO pela
 * Supabase CLI a partir do replay local de `supabase/migrations`
 * (`npm --prefix web run gen:types`; o job de CI "Database Types" falha se o
 * arquivo divergir do schema). Este arquivo NÃO redeclara tabelas, colunas nem
 * RPCs: deriva o `Database` do gerado (ampliando só os argumentos `DEFAULT NULL`
 * listados em `NullDefaultArgs`) e define os tipos auxiliares de domínio abaixo.
 *
 * Os uniões literais abaixo espelham CHECK constraints das migrations. A CLI as
 * gera como `string` (não são enums do Postgres), então quem precisar do tipo
 * estreito usa uma guarda explícita sobre o valor lido do banco (por exemplo,
 * `isClinicMembershipRole` em `lib/server-authorization.ts`), nunca um cast.
 */
import type { Database as GeneratedDatabase, Json as GeneratedJson } from './database.generated.ts'

export type Json = GeneratedJson

type GeneratedPublic = GeneratedDatabase['public']
type GeneratedFunctions = GeneratedPublic['Functions']

/** Falha no `tsc` se a RPC ou o argumento deixar de existir no tipo gerado. */
type ArgName<F extends keyof GeneratedFunctions, K extends keyof GeneratedFunctions[F]['Args']> = K

/**
 * Argumentos declarados `DEFAULT NULL` nas migrations que o app envia como
 * `null` explícito. A CLI gera argumento com default como `arg?: tipo`, sem
 * `| null`, mas o Postgres aceita o NULL e o resultado é o mesmo do default.
 * Só os listados aqui são ampliados; o resto segue exatamente o gerado.
 * - create_manual_lab_exam.p_laboratory: 20261201120300 (`text DEFAULT NULL`)
 * - record_pet_death.p_observacoes: 20261119120000 (`text DEFAULT NULL`)
 * - update_pet.p_expected_status: 20261202120300 (`text DEFAULT NULL`)
 */
type NullDefaultArgs = {
  create_manual_lab_exam: ArgName<'create_manual_lab_exam', 'p_laboratory'>
  record_pet_death: ArgName<'record_pet_death', 'p_observacoes'>
  update_pet: ArgName<'update_pet', 'p_expected_status'>
}

type AcceptNull<A, K extends PropertyKey> = { [P in keyof A]: P extends K ? A[P] | null : A[P] }

type Functions = {
  [F in keyof GeneratedFunctions]: F extends keyof NullDefaultArgs
    ? {
        Args: AcceptNull<GeneratedFunctions[F]['Args'], NullDefaultArgs[F]>
        Returns: GeneratedFunctions[F]['Returns']
      }
    : GeneratedFunctions[F]
}

export type Database = {
  public: Omit<GeneratedPublic, 'Functions'> & { Functions: Functions }
}

// profiles.role — CHECK em supabase/migrations (vet | tutor | admin).
export type UserRole = 'vet' | 'tutor' | 'admin'

// laudos_pdf.status — CHECK. 'abandonado' (20260718120000_laudo_upload_reservation.sql):
// compensação determinística de uma reserva nunca concluída. 'aguardando_revisao'
// (ITER-002, D3; 20261201120000): resultado de IA finalizado que ainda não passou
// pela revisão humana; não entra na evolução, nos gráficos nem no export.
export type LaudoStatus =
  | 'pendente'
  | 'processando'
  | 'aguardando_revisao'
  | 'concluido'
  | 'erro'
  | 'abandonado'

// ADR-001 tenancy — CHECKs de supabase/migrations/20260718100000_tenancy_expand.sql.
export type ClinicStatus = 'active' | 'suspended'
export type ClinicMembershipRole = 'clinic_admin' | 'vet' | 'recepcao'
export type ClinicMembershipStatus = 'active' | 'inactive'
export type LaudoResultadoOrigem = 'pdf_ia' | 'pdf_local' | 'manual'
export type ExamResultStatusRef = 'normal' | 'alto' | 'baixo' | 'indisponivel'
