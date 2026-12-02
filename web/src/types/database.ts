/**
 * Tipos TypeScript para o schema Supabase (Vet do Rim).
 * Tabelas cobertas: profiles, tutores, pets, triagens, follow_ups,
 * colaboradores, laudos_pdf, clinics, clinic_memberships.
 * Atualizado em: 2026-05-15 (base) + 2026-07-19 (tenancy Fase 1.5).
 *
 * ATENCAO (ADR-001 §6.4 / docs/architecture/fase1-tenancy-implementation-spec.md
 * §5.4): os tipos de tenancy abaixo (clinics, clinic_memberships, e as colunas
 * clinic_id/created_by nas tabelas legadas) foram escritos a mao a partir das
 * migrations `20260718100000_tenancy_expand.sql` e
 * `20260718100100_tenancy_backfill_default_clinic.sql`. NAO sao gerados pela
 * CLI do Supabase. Este arquivo inteiro deve ser regenerado a partir do schema
 * real (`supabase gen types typescript`) assim que o db-sage rodar isso contra
 * o projeto efemero/remoto — nao remover esta nota ate a regeneracao ocorrer.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type UserRole = 'vet' | 'tutor' | 'admin'

// 'abandonado' foi adicionado em 20260718120000_laudo_upload_reservation.sql
// (Tarefa 2.5): compensacao deterministica de uma reserva de upload nunca
// concluida por private.abandon_laudo_upload.
// 'aguardando_revisao' (ITER-002, D3; migration 20261201120000): resultado de
// IA finalizado que ainda nao passou pela revisao humana. Nao entra na
// evolucao, nos graficos nem no export (que leem apenas 'concluido').
export type LaudoStatus =
  | 'pendente'
  | 'processando'
  | 'aguardando_revisao'
  | 'concluido'
  | 'erro'
  | 'abandonado'

// ADR-001 tenancy — ver supabase/migrations/20260718100000_tenancy_expand.sql
export type ClinicStatus = 'active' | 'suspended'
export type ClinicMembershipRole = 'clinic_admin' | 'vet' | 'recepcao'
export type ClinicMembershipStatus = 'active' | 'inactive'
export type LaudoResultadoOrigem = 'pdf_ia' | 'pdf_local' | 'manual'
export type ExamResultStatusRef = 'normal' | 'alto' | 'baixo' | 'indisponivel'

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          role: UserRole
          full_name: string | null
          document: string | null
          phone: string | null
          address: string | null
          ai_quota_limit: number | null
          ai_quota_used: number | null
          ai_quota_reset_date: string | null
          // ITER-002 (20261201120500, B2): número do ciclo de cota.
          ai_quota_cycle_seq: number
          created_at: string | null
        }
        Insert: {
          id: string
          role: UserRole
          full_name?: string | null
          document?: string | null
          phone?: string | null
          address?: string | null
          ai_quota_limit?: number | null
          ai_quota_used?: number | null
          ai_quota_reset_date?: string | null
          ai_quota_cycle_seq?: number
          created_at?: string | null
        }
        Update: {
          id?: string
          role?: UserRole
          full_name?: string | null
          document?: string | null
          phone?: string | null
          address?: string | null
          ai_quota_limit?: number | null
          ai_quota_used?: number | null
          ai_quota_reset_date?: string | null
          ai_quota_cycle_seq?: number
          created_at?: string | null
        }
        Relationships: []
      }
      tutores: {
        Row: {
          id: string
          nome: string
          cpf: string | null
          telefone: string
          email: string | null
          cep: string | null
          endereco: string | null
          cidade: string | null
          estado: string | null
          lgpd_aceito_em: string | null
          lgpd_ip: string | null
          // ADR-001 tenancy: nullable ate o backfill+enforce remoto rodarem.
          clinic_id: string | null
          created_by: string | null
          criado_em: string
          atualizado_em: string
        }
        Insert: {
          id?: string
          nome: string
          cpf?: string | null
          telefone: string
          email?: string | null
          cep?: string | null
          endereco?: string | null
          cidade?: string | null
          estado?: string | null
          lgpd_aceito_em?: string | null
          lgpd_ip?: string | null
          clinic_id?: string | null
          created_by?: string | null
          criado_em?: string
          atualizado_em?: string
        }
        Update: Partial<Database['public']['Tables']['tutores']['Insert']>
        Relationships: []
      }
      pets: {
        Row: {
          id: string
          tutor_id: string
          nome: string
          especie: string
          raca: string | null
          idade_anos: number | null
          idade_meses: number | null
          peso_atual: number | null
          status_paciente: string
          data_obito: string | null
          clinic_id: string | null
          created_by: string | null
          criado_em: string
          atualizado_em: string
        }
        Insert: {
          id?: string
          tutor_id: string
          nome: string
          especie: string
          raca?: string | null
          idade_anos?: number | null
          idade_meses?: number | null
          peso_atual?: number | null
          status_paciente?: string
          data_obito?: string | null
          clinic_id?: string | null
          created_by?: string | null
          criado_em?: string
          atualizado_em?: string
        }
        Update: Partial<Database['public']['Tables']['pets']['Insert']>
        Relationships: []
      }
      triagens: {
        Row: {
          id: string
          pet_id: string
          tutor_id: string | null
          status: string
          observacoes: string | null
          clinic_id: string | null
          created_by: string | null
          criado_em: string
          atualizado_em: string
        }
        Insert: {
          id?: string
          pet_id: string
          tutor_id?: string | null
          status?: string
          observacoes?: string | null
          clinic_id?: string | null
          created_by?: string | null
          criado_em?: string
          atualizado_em?: string
        }
        Update: Partial<Database['public']['Tables']['triagens']['Insert']>
        Relationships: []
      }
      follow_ups: {
        Row: {
          id: string
          triagem_id: string
          opt_out: boolean
          canal: string | null
          scheduled_at: string | null
          sent_at: string | null
          clinic_id: string | null
          created_by: string | null
          criado_em: string
          atualizado_em: string
        }
        Insert: {
          id?: string
          triagem_id: string
          opt_out?: boolean
          canal?: string | null
          scheduled_at?: string | null
          sent_at?: string | null
          clinic_id?: string | null
          created_by?: string | null
          criado_em?: string
          atualizado_em?: string
        }
        Update: Partial<Database['public']['Tables']['follow_ups']['Insert']>
        Relationships: []
      }
      colaboradores: {
        Row: {
          id: string
          supabase_uid: string | null
          nome: string
          email: string
          cargo: string
          nivel_acesso: string
          crmv: string | null
          telefone: string | null
          ativo: boolean
          termos_aceitos_em: string | null
          clinic_id: string | null
          created_by: string | null
          criado_em: string
          atualizado_em: string
        }
        Insert: {
          id?: string
          supabase_uid?: string | null
          nome: string
          email: string
          cargo: string
          nivel_acesso: string
          crmv?: string | null
          telefone?: string | null
          ativo?: boolean
          termos_aceitos_em?: string | null
          clinic_id?: string | null
          created_by?: string | null
          criado_em?: string
          atualizado_em?: string
        }
        Update: Partial<Database['public']['Tables']['colaboradores']['Insert']>
        Relationships: []
      }
      laudos_pdf: {
        Row: {
          id: string
          pet_id: string
          vet_id: string | null
          storage_path: string | null
          nome_arquivo: string
          tipo_exame: string
          status: LaudoStatus
          resultado_ia: Json | null
          // ITER-002: inclui 'review_rejected' (A1) e 'stale_processing_recovered' (D8).
          erro_ia: string | null
          tamanho_bytes: number | null
          clinic_id: string | null
          created_by: string | null
          storage_deleted_at: string | null
          pdf_sha256: string | null
          origem_resultado: LaudoResultadoOrigem
          // Tarefa 2.5 (20260718120000): trilha de compensacao de reserva.
          abandoned_at: string | null
          abandoned_by: string | null
          // ITER-002 (20261201120000): revisao humana do resultado.
          reviewed_at: string | null
          reviewed_by: string | null
          resultado_ia_original: Json | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          pet_id: string
          vet_id?: string | null
          storage_path?: string | null
          nome_arquivo: string
          tipo_exame?: string
          status?: LaudoStatus
          resultado_ia?: Json | null
          erro_ia?: string | null
          tamanho_bytes?: number | null
          clinic_id?: string | null
          created_by?: string | null
          storage_deleted_at?: string | null
          pdf_sha256?: string | null
          origem_resultado?: LaudoResultadoOrigem
          abandoned_at?: string | null
          abandoned_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          resultado_ia_original?: Json | null
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database['public']['Tables']['laudos_pdf']['Insert']>
        Relationships: []
      }
      exam_result_items: {
        Row: {
          id: string
          laudo_id: string
          clinic_id: string
          pet_id: string
          parametro: string
          categoria: string
          valor: number | null
          unidade: string | null
          ref_min: number | null
          ref_max: number | null
          especie: 'canino' | 'felino' | 'outro'
          status_ref: ExamResultStatusRef | null
          data_coleta: string | null
          extracted_at: string
          created_at: string
        }
        Insert: {
          id?: string
          laudo_id: string
          clinic_id: string
          pet_id: string
          parametro: string
          categoria: string
          valor?: number | null
          unidade?: string | null
          ref_min?: number | null
          ref_max?: number | null
          especie?: 'canino' | 'felino' | 'outro'
          status_ref?: ExamResultStatusRef | null
          data_coleta?: string | null
          extracted_at?: string
          created_at?: string
        }
        Update: Partial<Database['public']['Tables']['exam_result_items']['Insert']>
        Relationships: []
      }
      // ADR-001 tenant root — supabase/migrations/20260718100000_tenancy_expand.sql
      clinics: {
        Row: {
          id: string
          nome: string
          status: ClinicStatus
          created_by: string | null
          criado_em: string
          atualizado_em: string
        }
        Insert: {
          id?: string
          nome: string
          status?: ClinicStatus
          created_by?: string | null
          criado_em?: string
          atualizado_em?: string
        }
        Update: Partial<Database['public']['Tables']['clinics']['Insert']>
        Relationships: []
      }
      // ADR-001 authorization source — profiles.role deixa de ser a fronteira
      // quando o enforce ligar; ate la, coexiste com a checagem por papel.
      clinic_memberships: {
        Row: {
          clinic_id: string
          user_id: string
          role: ClinicMembershipRole
          status: ClinicMembershipStatus
          created_by: string | null
          criado_em: string
          atualizado_em: string
        }
        Insert: {
          clinic_id: string
          user_id: string
          role: ClinicMembershipRole
          status?: ClinicMembershipStatus
          created_by?: string | null
          criado_em?: string
          atualizado_em?: string
        }
        Update: Partial<Database['public']['Tables']['clinic_memberships']['Insert']>
        Relationships: []
      }
      pet_death_events: {
        Row: {
          id: string
          clinic_id: string
          pet_id: string
          actor_user_id: string
          previous_status: string
          data_obito: string
          motivo: string
          observacoes: string | null
          triagens_encerradas: number
          follow_ups_cancelados: number
          recorded_at: string
        }
        Insert: {
          id?: string
          clinic_id: string
          pet_id: string
          actor_user_id: string
          previous_status: string
          data_obito: string
          motivo: string
          observacoes?: string | null
          triagens_encerradas?: number
          follow_ups_cancelados?: number
          recorded_at?: string
        }
        Update: Partial<Database['public']['Tables']['pet_death_events']['Insert']>
        Relationships: []
      }
    }
    Views: Record<string, never>
    // Tarefa 2.5 (20260718120000_laudo_upload_reservation.sql): as duas RPCs
    // de reserva/abandono chamadas diretamente pelo browser autenticado (via
    // API Next.js server-side) — ao contrario de claim/finalize/refund
    // (somente service_role, tipadas separadamente em
    // supabase/functions/parse-laudo/database.types.ts).
    Functions: {
      reserve_laudo_upload: {
        Args: { p_pet_id: string }
        Returns: { laudo_id: string; storage_bucket: string; storage_path: string }[]
      }
      abandon_laudo_upload: {
        Args: { p_laudo_id: string }
        Returns: { disposition: string; storage_bucket: string | null; storage_path: string | null }[]
      }
      consume_clinical_rate_limit: {
        Args: {
          p_scope:
          | 'laudo_reserve'
          | 'laudo_abandon'
          | 'laudo_local_extraction'
          | 'laudo_ai_parse'
          | 'lab_export'
          | 'pets_mutation'
          | 'tutores_mutation'
          | 'profile_mutation'
          // ITER-003 (M6, 20261202120500): troca de clínica ativa, 30/60 s.
          | 'active_clinic_switch'
        }
        Returns: { allowed: boolean; retry_after_seconds: number }[]
      }
      populate_exam_result_items: {
        Args: { p_laudo_id: string }
        Returns: number
      }
      purge_old_claim_events: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      // ITER-002 (20261201120200): assinatura e retorno mudaram (antes () -> integer).
      recover_expired_laudo_claims: {
        Args: { p_limit?: number }
        Returns: { recovered: number; failed: number; orphans_released: number }[]
      }
      // ITER-002 (20261201120300): RPCs service_role-only; a rota autoriza
      // antes e a funcao revalida clinica + membership (D5).
      confirm_laudo_ia_review: {
        Args: {
          p_clinic_id: string
          p_actor_user_id: string
          p_laudo_id: string
          p_reviewed_result: Json
          p_units: Json
        }
        Returns: { disposition: 'confirmed' | 'already_confirmed'; laudo_id: string }[]
      }
      // ITER-002 A1 (20261201120500): aguardando_revisao -> erro ('review_rejected').
      reject_laudo_ia_review: {
        Args: {
          p_clinic_id: string
          p_actor_user_id: string
          p_laudo_id: string
        }
        Returns: { disposition: 'rejected' | 'already_rejected'; laudo_id: string }[]
      }
      save_local_laudo_result: {
        Args: {
          p_clinic_id: string
          p_actor_user_id: string
          p_laudo_id: string
          p_idempotency_key: string
          p_result: Json
        }
        Returns: { disposition: 'applied' | 'already_applied'; laudo_id: string }[]
      }
      create_manual_lab_exam: {
        Args: {
          p_clinic_id: string
          p_actor_user_id: string
          p_pet_id: string
          p_idempotency_key: string
          p_result: Json
          p_laboratory?: string | null
        }
        Returns: { disposition: 'created' | 'already_applied'; laudo_id: string }[]
      }
      record_pet_death: {
        Args: {
          p_clinic_id: string
          p_actor_user_id: string
          p_pet_id: string
          p_data_obito: string
          p_motivo: string
          p_observacoes?: string | null
        }
        Returns: {
          event_id: string
          pet_id: string
          clinic_id: string
          previous_status: string
          data_obito: string
          triagens_encerradas: number
          follow_ups_cancelados: number
          recorded_at: string
        }[]
      }
      // ITER-003 (D1 = i) — escritos à mão a partir de
      // 20261202120300_iter003_tutores_pets_write_rpc.sql e
      // 20261202120500_iter003_anonymous_rate_limit.sql (a CLI não gera tipos
      // neste ambiente). EXECUTE só para service_role; payload é lista fechada.
      create_tutor: {
        Args: { p_clinic_id: string; p_actor_user_id: string; p_payload: Json }
        Returns: { disposition: string; tutor_id: string }[]
      }
      update_tutor: {
        Args: { p_clinic_id: string; p_actor_user_id: string; p_tutor_id: string; p_payload: Json }
        Returns: { disposition: string; tutor_id: string }[]
      }
      create_pet: {
        Args: { p_clinic_id: string; p_actor_user_id: string; p_payload: Json }
        Returns: { disposition: string; pet_id: string }[]
      }
      update_pet: {
        Args: {
          p_clinic_id: string
          p_actor_user_id: string
          p_pet_id: string
          p_payload: Json
          p_expected_status?: string | null
        }
        Returns: { disposition: string; pet_id: string }[]
      }
      consume_anonymous_rate_limit: {
        Args: { p_scope: 'auth_callback' | 'auth_confirm'; p_key_hash: string }
        Returns: { allowed: boolean; retry_after_seconds: number }[]
      }
    }
    Enums: Record<string, never>
  }
}
