// ARQUIVO GERADO: NÃO EDITAR À MÃO.
// Fonte: replay local de supabase/migrations (supabase db reset --local --no-seed),
// gerado por `npm --prefix web run gen:types` com a Supabase CLI 2.107.0
// (supabase gen types typescript --local --schema public).
// O CI (job "Database Types") regenera e falha com `git diff --exit-code` se este
// arquivo divergir do schema das migrations (ITER-004 AC10).
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      clinic_memberships: {
        Row: {
          atualizado_em: string
          clinic_id: string
          created_by: string | null
          criado_em: string
          role: string
          status: string
          user_id: string
        }
        Insert: {
          atualizado_em?: string
          clinic_id: string
          created_by?: string | null
          criado_em?: string
          role: string
          status?: string
          user_id: string
        }
        Update: {
          atualizado_em?: string
          clinic_id?: string
          created_by?: string | null
          criado_em?: string
          role?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinic_memberships_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      clinics: {
        Row: {
          atualizado_em: string
          created_by: string | null
          criado_em: string
          id: string
          nome: string
          status: string
        }
        Insert: {
          atualizado_em?: string
          created_by?: string | null
          criado_em?: string
          id?: string
          nome: string
          status?: string
        }
        Update: {
          atualizado_em?: string
          created_by?: string | null
          criado_em?: string
          id?: string
          nome?: string
          status?: string
        }
        Relationships: []
      }
      colaboradores: {
        Row: {
          ativo: boolean
          atualizado_em: string
          cargo: string
          clinic_id: string
          created_by: string | null
          criado_em: string
          crmv: string | null
          email: string
          id: string
          nivel_acesso: string
          nome: string
          supabase_uid: string | null
          telefone: string | null
          termos_aceitos_em: string | null
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          cargo: string
          clinic_id: string
          created_by?: string | null
          criado_em?: string
          crmv?: string | null
          email: string
          id?: string
          nivel_acesso?: string
          nome: string
          supabase_uid?: string | null
          telefone?: string | null
          termos_aceitos_em?: string | null
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          cargo?: string
          clinic_id?: string
          created_by?: string | null
          criado_em?: string
          crmv?: string | null
          email?: string
          id?: string
          nivel_acesso?: string
          nome?: string
          supabase_uid?: string | null
          telefone?: string | null
          termos_aceitos_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_colaboradores_clinic"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_colaboradores_membership_same_clinic"
            columns: ["clinic_id", "supabase_uid"]
            isOneToOne: false
            referencedRelation: "clinic_memberships"
            referencedColumns: ["clinic_id", "user_id"]
          },
        ]
      }
      exam_result_items: {
        Row: {
          categoria: string
          clinic_id: string
          created_at: string
          data_coleta: string | null
          especie: string
          extracted_at: string
          id: string
          laudo_id: string
          parametro: string
          pet_id: string
          ref_max: number | null
          ref_min: number | null
          status_ref: string | null
          unidade: string | null
          valor: number | null
        }
        Insert: {
          categoria: string
          clinic_id: string
          created_at?: string
          data_coleta?: string | null
          especie?: string
          extracted_at?: string
          id?: string
          laudo_id: string
          parametro: string
          pet_id: string
          ref_max?: number | null
          ref_min?: number | null
          status_ref?: string | null
          unidade?: string | null
          valor?: number | null
        }
        Update: {
          categoria?: string
          clinic_id?: string
          created_at?: string
          data_coleta?: string | null
          especie?: string
          extracted_at?: string
          id?: string
          laudo_id?: string
          parametro?: string
          pet_id?: string
          ref_max?: number | null
          ref_min?: number | null
          status_ref?: string | null
          unidade?: string | null
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_result_items_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_result_items_laudo_id_fkey"
            columns: ["laudo_id"]
            isOneToOne: false
            referencedRelation: "laudos_pdf"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_result_items_pet_id_fkey"
            columns: ["pet_id"]
            isOneToOne: false
            referencedRelation: "pets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_exam_items_laudo_same_clinic"
            columns: ["clinic_id", "laudo_id"]
            isOneToOne: false
            referencedRelation: "laudos_pdf"
            referencedColumns: ["clinic_id", "id"]
          },
          {
            foreignKeyName: "fk_exam_items_pet_same_clinic"
            columns: ["clinic_id", "pet_id"]
            isOneToOne: false
            referencedRelation: "pets"
            referencedColumns: ["clinic_id", "id"]
          },
        ]
      }
      follow_ups: {
        Row: {
          atualizado_em: string
          canal: string | null
          clinic_id: string
          created_by: string | null
          criado_em: string
          id: string
          opt_out: boolean
          scheduled_at: string | null
          sent_at: string | null
          triagem_id: string
        }
        Insert: {
          atualizado_em?: string
          canal?: string | null
          clinic_id: string
          created_by?: string | null
          criado_em?: string
          id?: string
          opt_out?: boolean
          scheduled_at?: string | null
          sent_at?: string | null
          triagem_id: string
        }
        Update: {
          atualizado_em?: string
          canal?: string | null
          clinic_id?: string
          created_by?: string | null
          criado_em?: string
          id?: string
          opt_out?: boolean
          scheduled_at?: string | null
          sent_at?: string | null
          triagem_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_follow_ups_clinic"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_follow_ups_triagem_same_clinic"
            columns: ["clinic_id", "triagem_id"]
            isOneToOne: false
            referencedRelation: "triagens"
            referencedColumns: ["clinic_id", "id"]
          },
          {
            foreignKeyName: "follow_ups_triagem_id_fkey"
            columns: ["triagem_id"]
            isOneToOne: false
            referencedRelation: "triagens"
            referencedColumns: ["id"]
          },
        ]
      }
      laudos_pdf: {
        Row: {
          abandoned_at: string | null
          abandoned_by: string | null
          clinic_id: string
          created_at: string
          created_by: string | null
          erro_ia: string | null
          ia_provenance: Json | null
          id: string
          nome_arquivo: string
          origem_resultado: string
          pdf_sha256: string | null
          pet_id: string
          resultado_ia: Json | null
          resultado_ia_original: Json | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          storage_deleted_at: string | null
          storage_path: string | null
          tamanho_bytes: number | null
          tipo_exame: string
          updated_at: string
          vet_id: string | null
        }
        Insert: {
          abandoned_at?: string | null
          abandoned_by?: string | null
          clinic_id: string
          created_at?: string
          created_by?: string | null
          erro_ia?: string | null
          ia_provenance?: Json | null
          id?: string
          nome_arquivo: string
          origem_resultado?: string
          pdf_sha256?: string | null
          pet_id: string
          resultado_ia?: Json | null
          resultado_ia_original?: Json | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          storage_deleted_at?: string | null
          storage_path?: string | null
          tamanho_bytes?: number | null
          tipo_exame?: string
          updated_at?: string
          vet_id?: string | null
        }
        Update: {
          abandoned_at?: string | null
          abandoned_by?: string | null
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          erro_ia?: string | null
          ia_provenance?: Json | null
          id?: string
          nome_arquivo?: string
          origem_resultado?: string
          pdf_sha256?: string | null
          pet_id?: string
          resultado_ia?: Json | null
          resultado_ia_original?: Json | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          storage_deleted_at?: string | null
          storage_path?: string | null
          tamanho_bytes?: number | null
          tipo_exame?: string
          updated_at?: string
          vet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_laudos_pdf_clinic"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_laudos_pdf_pet_same_clinic"
            columns: ["clinic_id", "pet_id"]
            isOneToOne: false
            referencedRelation: "pets"
            referencedColumns: ["clinic_id", "id"]
          },
          {
            foreignKeyName: "fk_laudos_pdf_vet_membership"
            columns: ["clinic_id", "vet_id"]
            isOneToOne: false
            referencedRelation: "clinic_memberships"
            referencedColumns: ["clinic_id", "user_id"]
          },
          {
            foreignKeyName: "laudos_pdf_pet_id_fkey"
            columns: ["pet_id"]
            isOneToOne: false
            referencedRelation: "pets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "laudos_pdf_vet_id_fkey"
            columns: ["vet_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pet_death_events: {
        Row: {
          actor_user_id: string
          clinic_id: string
          data_obito: string
          follow_ups_cancelados: number
          id: string
          motivo: string
          observacoes: string | null
          pet_id: string
          previous_status: string
          recorded_at: string
          triagens_encerradas: number
        }
        Insert: {
          actor_user_id: string
          clinic_id: string
          data_obito: string
          follow_ups_cancelados?: number
          id?: string
          motivo: string
          observacoes?: string | null
          pet_id: string
          previous_status: string
          recorded_at?: string
          triagens_encerradas?: number
        }
        Update: {
          actor_user_id?: string
          clinic_id?: string
          data_obito?: string
          follow_ups_cancelados?: number
          id?: string
          motivo?: string
          observacoes?: string | null
          pet_id?: string
          previous_status?: string
          recorded_at?: string
          triagens_encerradas?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_pet_death_events_pet_same_clinic"
            columns: ["clinic_id", "pet_id"]
            isOneToOne: false
            referencedRelation: "pets"
            referencedColumns: ["clinic_id", "id"]
          },
          {
            foreignKeyName: "pet_death_events_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      pets: {
        Row: {
          atualizado_em: string
          clinic_id: string
          created_by: string | null
          criado_em: string
          data_obito: string | null
          especie: string
          id: string
          idade_anos: number | null
          idade_meses: number | null
          nome: string
          peso_atual: number | null
          raca: string | null
          status_paciente: string
          tutor_id: string
        }
        Insert: {
          atualizado_em?: string
          clinic_id: string
          created_by?: string | null
          criado_em?: string
          data_obito?: string | null
          especie: string
          id?: string
          idade_anos?: number | null
          idade_meses?: number | null
          nome: string
          peso_atual?: number | null
          raca?: string | null
          status_paciente?: string
          tutor_id: string
        }
        Update: {
          atualizado_em?: string
          clinic_id?: string
          created_by?: string | null
          criado_em?: string
          data_obito?: string | null
          especie?: string
          id?: string
          idade_anos?: number | null
          idade_meses?: number | null
          nome?: string
          peso_atual?: number | null
          raca?: string | null
          status_paciente?: string
          tutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_pets_clinic"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_pets_tutor_same_clinic"
            columns: ["clinic_id", "tutor_id"]
            isOneToOne: false
            referencedRelation: "tutores"
            referencedColumns: ["clinic_id", "id"]
          },
          {
            foreignKeyName: "pets_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutores"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          address: string | null
          ai_quota_cycle_seq: number
          ai_quota_limit: number | null
          ai_quota_reset_date: string | null
          ai_quota_used: number | null
          created_at: string | null
          document: string | null
          full_name: string | null
          id: string
          phone: string | null
          role: string
        }
        Insert: {
          address?: string | null
          ai_quota_cycle_seq?: number
          ai_quota_limit?: number | null
          ai_quota_reset_date?: string | null
          ai_quota_used?: number | null
          created_at?: string | null
          document?: string | null
          full_name?: string | null
          id: string
          phone?: string | null
          role?: string
        }
        Update: {
          address?: string | null
          ai_quota_cycle_seq?: number
          ai_quota_limit?: number | null
          ai_quota_reset_date?: string | null
          ai_quota_used?: number | null
          created_at?: string | null
          document?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          role?: string
        }
        Relationships: []
      }
      triagens: {
        Row: {
          atualizado_em: string
          clinic_id: string
          created_by: string | null
          criado_em: string
          id: string
          observacoes: string | null
          pet_id: string
          status: string
          tutor_id: string | null
        }
        Insert: {
          atualizado_em?: string
          clinic_id: string
          created_by?: string | null
          criado_em?: string
          id?: string
          observacoes?: string | null
          pet_id: string
          status?: string
          tutor_id?: string | null
        }
        Update: {
          atualizado_em?: string
          clinic_id?: string
          created_by?: string | null
          criado_em?: string
          id?: string
          observacoes?: string | null
          pet_id?: string
          status?: string
          tutor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_triagens_clinic"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_triagens_pet_same_clinic"
            columns: ["clinic_id", "pet_id"]
            isOneToOne: false
            referencedRelation: "pets"
            referencedColumns: ["clinic_id", "id"]
          },
          {
            foreignKeyName: "fk_triagens_pet_tutor_same_clinic"
            columns: ["clinic_id", "pet_id", "tutor_id"]
            isOneToOne: false
            referencedRelation: "pets"
            referencedColumns: ["clinic_id", "id", "tutor_id"]
          },
          {
            foreignKeyName: "triagens_pet_id_fkey"
            columns: ["pet_id"]
            isOneToOne: false
            referencedRelation: "pets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "triagens_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutores"
            referencedColumns: ["id"]
          },
        ]
      }
      tutores: {
        Row: {
          atualizado_em: string
          cep: string | null
          cidade: string | null
          clinic_id: string
          cpf: string | null
          created_by: string | null
          criado_em: string
          email: string | null
          endereco: string | null
          estado: string | null
          id: string
          lgpd_aceito_em: string | null
          lgpd_ip: string | null
          nome: string
          telefone: string
        }
        Insert: {
          atualizado_em?: string
          cep?: string | null
          cidade?: string | null
          clinic_id: string
          cpf?: string | null
          created_by?: string | null
          criado_em?: string
          email?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          lgpd_aceito_em?: string | null
          lgpd_ip?: string | null
          nome: string
          telefone: string
        }
        Update: {
          atualizado_em?: string
          cep?: string | null
          cidade?: string | null
          clinic_id?: string
          cpf?: string | null
          created_by?: string | null
          criado_em?: string
          email?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          lgpd_aceito_em?: string | null
          lgpd_ip?: string | null
          nome?: string
          telefone?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_tutores_clinic"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      abandon_laudo_upload: {
        Args: { p_laudo_id: string }
        Returns: {
          disposition: string
          storage_bucket: string
          storage_path: string
        }[]
      }
      claim_laudo_ia: {
        Args: {
          p_actor_user_id: string
          p_clinic_id: string
          p_idempotency_key: string
          p_laudo_id: string
        }
        Returns: {
          attempt_count: number
          claim_id: string
          claim_token: string
          disposition: string
          lease_expires_at: string
          quota_limit: number
          quota_used: number
          storage_bucket: string
          storage_path: string
        }[]
      }
      confirm_laudo_ia_review: {
        Args: {
          p_actor_user_id: string
          p_clinic_id: string
          p_laudo_id: string
          p_reviewed_result: Json
          p_units: Json
        }
        Returns: {
          disposition: string
          laudo_id: string
        }[]
      }
      consume_anonymous_rate_limit: {
        Args: { p_key_hash: string; p_scope: string }
        Returns: {
          allowed: boolean
          retry_after_seconds: number
        }[]
      }
      consume_clinical_rate_limit: {
        Args: { p_scope: string }
        Returns: {
          allowed: boolean
          retry_after_seconds: number
        }[]
      }
      create_manual_lab_exam: {
        Args: {
          p_actor_user_id: string
          p_clinic_id: string
          p_idempotency_key: string
          p_laboratory?: string
          p_pet_id: string
          p_result: Json
        }
        Returns: {
          disposition: string
          laudo_id: string
        }[]
      }
      create_pet: {
        Args: { p_actor_user_id: string; p_clinic_id: string; p_payload: Json }
        Returns: {
          disposition: string
          pet_id: string
        }[]
      }
      create_tutor: {
        Args: { p_actor_user_id: string; p_clinic_id: string; p_payload: Json }
        Returns: {
          disposition: string
          tutor_id: string
        }[]
      }
      finalize_laudo_ia: {
        Args: {
          p_actor_user_id: string
          p_claim_id: string
          p_claim_token: string
          p_clinic_id: string
          p_idempotency_key: string
          p_laudo_id: string
          p_provenance?: Json
          p_provider_code: string
          p_result: Json
        }
        Returns: {
          disposition: string
          quota_limit: number
          quota_used: number
        }[]
      }
      increment_ai_quota: { Args: { user_id: string }; Returns: number }
      populate_exam_result_items: {
        Args: { p_laudo_id: string }
        Returns: number
      }
      purge_old_claim_events: { Args: never; Returns: number }
      record_pet_death: {
        Args: {
          p_actor_user_id: string
          p_clinic_id: string
          p_data_obito: string
          p_motivo: string
          p_observacoes?: string
          p_pet_id: string
        }
        Returns: {
          clinic_id: string
          data_obito: string
          event_id: string
          follow_ups_cancelados: number
          pet_id: string
          previous_status: string
          recorded_at: string
          triagens_encerradas: number
        }[]
      }
      recover_expired_laudo_claims: {
        Args: { p_limit?: number }
        Returns: {
          failed: number
          orphans_released: number
          recovered: number
        }[]
      }
      refund_laudo_ia: {
        Args: {
          p_actor_user_id: string
          p_claim_id: string
          p_claim_token: string
          p_clinic_id: string
          p_error_code: string
          p_idempotency_key: string
          p_laudo_id: string
          p_retryable: boolean
        }
        Returns: {
          disposition: string
          quota_limit: number
          quota_used: number
        }[]
      }
      reject_laudo_ia_review: {
        Args: {
          p_actor_user_id: string
          p_clinic_id: string
          p_laudo_id: string
        }
        Returns: {
          disposition: string
          laudo_id: string
        }[]
      }
      reserve_laudo_upload: {
        Args: { p_pet_id: string }
        Returns: {
          laudo_id: string
          storage_bucket: string
          storage_path: string
        }[]
      }
      save_local_laudo_result: {
        Args: {
          p_actor_user_id: string
          p_clinic_id: string
          p_idempotency_key: string
          p_laudo_id: string
          p_result: Json
        }
        Returns: {
          disposition: string
          laudo_id: string
        }[]
      }
      update_pet: {
        Args: {
          p_actor_user_id: string
          p_clinic_id: string
          p_expected_status?: string
          p_payload: Json
          p_pet_id: string
        }
        Returns: {
          disposition: string
          pet_id: string
        }[]
      }
      update_tutor: {
        Args: {
          p_actor_user_id: string
          p_clinic_id: string
          p_payload: Json
          p_tutor_id: string
        }
        Returns: {
          disposition: string
          tutor_id: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
