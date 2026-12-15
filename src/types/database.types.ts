export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      attendance: {
        Row: {
          check_in_date: string
          checked_in_at: string
          client_id: string
          created_at: string
          gym_id: string
          id: string
          membership_id: string
          session: string
          source: string
        }
        Insert: {
          check_in_date: string
          checked_in_at?: string
          client_id: string
          created_at?: string
          gym_id: string
          id?: string
          membership_id: string
          session: string
          source?: string
        }
        Update: {
          check_in_date?: string
          checked_in_at?: string
          client_id?: string
          created_at?: string
          gym_id?: string
          id?: string
          membership_id?: string
          session?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      class_block_exercises: {
        Row: {
          block_id: string
          duration_seconds: number | null
          exercise_id: string
          id: string
          notes: string | null
          position: number
          reps: number | null
          rest_seconds: number | null
          sets: number | null
          suggested_weight: string | null
        }
        Insert: {
          block_id: string
          duration_seconds?: number | null
          exercise_id: string
          id?: string
          notes?: string | null
          position?: number
          reps?: number | null
          rest_seconds?: number | null
          sets?: number | null
          suggested_weight?: string | null
        }
        Update: {
          block_id?: string
          duration_seconds?: number | null
          exercise_id?: string
          id?: string
          notes?: string | null
          position?: number
          reps?: number | null
          rest_seconds?: number | null
          sets?: number | null
          suggested_weight?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "class_block_exercises_block_id_fkey"
            columns: ["block_id"]
            isOneToOne: false
            referencedRelation: "class_blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_block_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      class_blocks: {
        Row: {
          daily_class_id: string
          id: string
          position: number
          title: string
        }
        Insert: {
          daily_class_id: string
          id?: string
          position?: number
          title: string
        }
        Update: {
          daily_class_id?: string
          id?: string
          position?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_blocks_daily_class_id_fkey"
            columns: ["daily_class_id"]
            isOneToOne: false
            referencedRelation: "daily_classes"
            referencedColumns: ["id"]
          },
        ]
      }
      class_templates: {
        Row: {
          created_at: string
          estimated_duration_minutes: number | null
          gym_id: string
          id: string
          is_active: boolean
          level: string | null
          name: string
          notes: string | null
          objective: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          estimated_duration_minutes?: number | null
          gym_id: string
          id?: string
          is_active?: boolean
          level?: string | null
          name: string
          notes?: string | null
          objective?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          estimated_duration_minutes?: number | null
          gym_id?: string
          id?: string
          is_active?: boolean
          level?: string | null
          name?: string
          notes?: string | null
          objective?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_templates_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      client_exercise_library: {
        Row: {
          client_id: string
          created_at: string
          exercise_id: string
          gym_id: string
          id: string
          is_active: boolean
          is_favorite: boolean
        }
        Insert: {
          client_id: string
          created_at?: string
          exercise_id: string
          gym_id: string
          id?: string
          is_active?: boolean
          is_favorite?: boolean
        }
        Update: {
          client_id?: string
          created_at?: string
          exercise_id?: string
          gym_id?: string
          id?: string
          is_active?: boolean
          is_favorite?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "client_exercise_library_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_exercise_library_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_exercise_library_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      client_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          attempts: number
          client_id: string
          created_at: string
          created_by: string
          expires_at: string
          gym_id: string
          id: string
          replaced_profile_id: string | null
          revoked_at: string | null
          revoked_by: string | null
          token_hash: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          attempts?: number
          client_id: string
          created_at?: string
          created_by: string
          expires_at: string
          gym_id: string
          id?: string
          replaced_profile_id?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          attempts?: number
          client_id?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          gym_id?: string
          id?: string
          replaced_profile_id?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_invitations_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_invitations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_invitations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_invitations_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_invitations_replaced_profile_id_fkey"
            columns: ["replaced_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_invitations_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      client_plan_debts: {
        Row: {
          amount_cents: number
          client_id: string
          created_at: string
          id: string
          membership_id: string | null
          paid_at: string | null
          payment_id: string | null
          plan_id: string | null
          request_id: string
        }
        Insert: {
          amount_cents: number
          client_id: string
          created_at?: string
          id?: string
          membership_id?: string | null
          paid_at?: string | null
          payment_id?: string | null
          plan_id?: string | null
          request_id: string
        }
        Update: {
          amount_cents?: number
          client_id?: string
          created_at?: string
          id?: string
          membership_id?: string | null
          paid_at?: string | null
          payment_id?: string | null
          plan_id?: string | null
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_plan_debts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_plan_debts_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_plan_debts_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_plan_debts_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      client_routine_blocks: {
        Row: {
          id: string
          position: number
          routine_day_id: string
          title: string
        }
        Insert: {
          id?: string
          position?: number
          routine_day_id: string
          title: string
        }
        Update: {
          id?: string
          position?: number
          routine_day_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_routine_blocks_routine_day_id_fkey"
            columns: ["routine_day_id"]
            isOneToOne: false
            referencedRelation: "client_routine_days"
            referencedColumns: ["id"]
          },
        ]
      }
      client_routine_days: {
        Row: {
          id: string
          position: number
          routine_id: string
          title: string
          weekday: string | null
        }
        Insert: {
          id?: string
          position?: number
          routine_id: string
          title: string
          weekday?: string | null
        }
        Update: {
          id?: string
          position?: number
          routine_id?: string
          title?: string
          weekday?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_routine_days_routine_id_fkey"
            columns: ["routine_id"]
            isOneToOne: false
            referencedRelation: "client_routines"
            referencedColumns: ["id"]
          },
        ]
      }
      client_routine_exercises: {
        Row: {
          block_id: string
          duration_seconds: number | null
          exercise_id: string
          id: string
          notes: string | null
          position: number
          reps: number | null
          rest_seconds: number | null
          sets: number | null
          suggested_weight: string | null
        }
        Insert: {
          block_id: string
          duration_seconds?: number | null
          exercise_id: string
          id?: string
          notes?: string | null
          position?: number
          reps?: number | null
          rest_seconds?: number | null
          sets?: number | null
          suggested_weight?: string | null
        }
        Update: {
          block_id?: string
          duration_seconds?: number | null
          exercise_id?: string
          id?: string
          notes?: string | null
          position?: number
          reps?: number | null
          rest_seconds?: number | null
          sets?: number | null
          suggested_weight?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_routine_exercises_block_id_fkey"
            columns: ["block_id"]
            isOneToOne: false
            referencedRelation: "client_routine_blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_routine_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      client_routine_sessions: {
        Row: {
          client_id: string
          created_at: string
          gym_id: string
          id: string
          note: string | null
          routine_day_id: string | null
          routine_id: string
          session_date: string
          status: string
        }
        Insert: {
          client_id: string
          created_at?: string
          gym_id: string
          id?: string
          note?: string | null
          routine_day_id?: string | null
          routine_id: string
          session_date: string
          status?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          gym_id?: string
          id?: string
          note?: string | null
          routine_day_id?: string | null
          routine_id?: string
          session_date?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_routine_sessions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_routine_sessions_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_routine_sessions_routine_day_id_fkey"
            columns: ["routine_day_id"]
            isOneToOne: false
            referencedRelation: "client_routine_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_routine_sessions_routine_id_fkey"
            columns: ["routine_id"]
            isOneToOne: false
            referencedRelation: "client_routines"
            referencedColumns: ["id"]
          },
        ]
      }
      client_routines: {
        Row: {
          client_id: string | null
          created_at: string
          created_by: string | null
          created_by_role: string | null
          custom_goal: string | null
          days_per_week: number | null
          description: string | null
          end_date: string | null
          goal: string | null
          gym_id: string
          id: string
          level: string | null
          notes: string | null
          source_id: string | null
          source_type: string | null
          start_date: string | null
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          created_by_role?: string | null
          custom_goal?: string | null
          days_per_week?: number | null
          description?: string | null
          end_date?: string | null
          goal?: string | null
          gym_id: string
          id?: string
          level?: string | null
          notes?: string | null
          source_id?: string | null
          source_type?: string | null
          start_date?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          created_by_role?: string | null
          custom_goal?: string | null
          days_per_week?: number | null
          description?: string | null
          end_date?: string | null
          goal?: string | null
          gym_id?: string
          id?: string
          level?: string | null
          notes?: string | null
          source_id?: string | null
          source_type?: string | null
          start_date?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_routines_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_routines_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      client_training_routine_favorites: {
        Row: {
          client_id: string
          created_at: string
          gym_id: string
          id: string
          routine_id: string
        }
        Insert: {
          client_id: string
          created_at?: string
          gym_id: string
          id?: string
          routine_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          gym_id?: string
          id?: string
          routine_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_training_routine_favorites_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_training_routine_favorites_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_training_routine_favorites_routine_id_fkey"
            columns: ["routine_id"]
            isOneToOne: false
            referencedRelation: "training_routines"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          auto_aprobacion: boolean
          birthdate: string | null
          comprobante_bloqueado: boolean
          comprobante_bloqueado_hasta: string | null
          created_at: string
          document_id: string | null
          emergency_contact: string | null
          entry_pin: string | null
          gym_id: string
          id: string
          notes: string | null
          profile_id: string
          strikes_data: Json | null
          updated_at: string
        }
        Insert: {
          auto_aprobacion?: boolean
          birthdate?: string | null
          comprobante_bloqueado?: boolean
          comprobante_bloqueado_hasta?: string | null
          created_at?: string
          document_id?: string | null
          emergency_contact?: string | null
          entry_pin?: string | null
          gym_id: string
          id?: string
          notes?: string | null
          profile_id: string
          strikes_data?: Json | null
          updated_at?: string
        }
        Update: {
          auto_aprobacion?: boolean
          birthdate?: string | null
          comprobante_bloqueado?: boolean
          comprobante_bloqueado_hasta?: string | null
          created_at?: string
          document_id?: string | null
          emergency_contact?: string | null
          entry_pin?: string | null
          gym_id?: string
          id?: string
          notes?: string | null
          profile_id?: string
          strikes_data?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_classes: {
        Row: {
          class_date: string
          created_at: string
          created_by: string | null
          estimated_duration_minutes: number | null
          gym_id: string
          id: string
          level: string | null
          notes: string | null
          objective: string | null
          source_routine_day_id: string | null
          source_routine_id: string | null
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          class_date: string
          created_at?: string
          created_by?: string | null
          estimated_duration_minutes?: number | null
          gym_id: string
          id?: string
          level?: string | null
          notes?: string | null
          objective?: string | null
          source_routine_day_id?: string | null
          source_routine_id?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          class_date?: string
          created_at?: string
          created_by?: string | null
          estimated_duration_minutes?: number | null
          gym_id?: string
          id?: string
          level?: string | null
          notes?: string | null
          objective?: string | null
          source_routine_day_id?: string | null
          source_routine_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_classes_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_classes_source_routine_day_id_fkey"
            columns: ["source_routine_day_id"]
            isOneToOne: false
            referencedRelation: "training_routine_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_classes_source_routine_id_fkey"
            columns: ["source_routine_id"]
            isOneToOne: false
            referencedRelation: "training_routines"
            referencedColumns: ["id"]
          },
        ]
      }
      exercises: {
        Row: {
          created_at: string
          created_by_role: string
          equipment: string | null
          exercise_type: string | null
          external_id: string | null
          gym_id: string
          id: string
          instructions: string | null
          is_active: boolean
          media_url: string | null
          media_urls: string[]
          muscle_group: string | null
          name: string
          owner_client_id: string | null
          secondary_muscle_groups: string[] | null
          source: string | null
          updated_at: string
          usage_tags: string[]
          visibility: string
        }
        Insert: {
          created_at?: string
          created_by_role?: string
          equipment?: string | null
          exercise_type?: string | null
          external_id?: string | null
          gym_id: string
          id?: string
          instructions?: string | null
          is_active?: boolean
          media_url?: string | null
          media_urls?: string[]
          muscle_group?: string | null
          name: string
          owner_client_id?: string | null
          secondary_muscle_groups?: string[] | null
          source?: string | null
          updated_at?: string
          usage_tags?: string[]
          visibility?: string
        }
        Update: {
          created_at?: string
          created_by_role?: string
          equipment?: string | null
          exercise_type?: string | null
          external_id?: string | null
          gym_id?: string
          id?: string
          instructions?: string | null
          is_active?: boolean
          media_url?: string | null
          media_urls?: string[]
          muscle_group?: string | null
          name?: string
          owner_client_id?: string | null
          secondary_muscle_groups?: string[] | null
          source?: string | null
          updated_at?: string
          usage_tags?: string[]
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercises_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercises_owner_client_id_fkey"
            columns: ["owner_client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_entries: {
        Row: {
          amount_cents: number
          concept: string
          created_at: string
          created_by: string | null
          gym_id: string
          id: string
          kind: string
          occurred_on: string
        }
        Insert: {
          amount_cents: number
          concept: string
          created_at?: string
          created_by?: string | null
          gym_id: string
          id?: string
          kind: string
          occurred_on?: string
        }
        Update: {
          amount_cents?: number
          concept?: string
          created_at?: string
          created_by?: string | null
          gym_id?: string
          id?: string
          kind?: string
          occurred_on?: string
        }
        Relationships: []
      }
      gym_config: {
        Row: {
          key: string
          value: Json
        }
        Insert: {
          key: string
          value: Json
        }
        Update: {
          key?: string
          value?: Json
        }
        Relationships: []
      }
      gyms: {
        Row: {
          apertura_segundos: number
          checkin_token: string
          created_at: string
          entry_mode: string
          currency: string
          daviplata_number: string | null
          daviplata_titular: string | null
          grace_days: number
          horario: string | null
          shelly_local_ip: string | null
          id: string
          logo_url: string | null
          name: string
          nequi_number: string | null
          nequi_titular: string | null
          slug: string
          timezone: string
          updated_at: string
        }
        Insert: {
          apertura_segundos?: number
          checkin_token?: string
          created_at?: string
          entry_mode?: string
          currency?: string
          daviplata_number?: string | null
          daviplata_titular?: string | null
          grace_days?: number
          horario?: string | null
          shelly_local_ip?: string | null
          id?: string
          logo_url?: string | null
          name: string
          nequi_number?: string | null
          nequi_titular?: string | null
          slug: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          apertura_segundos?: number
          checkin_token?: string
          created_at?: string
          entry_mode?: string
          currency?: string
          daviplata_number?: string | null
          daviplata_titular?: string | null
          grace_days?: number
          horario?: string | null
          shelly_local_ip?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          nequi_number?: string | null
          nequi_titular?: string | null
          slug?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      memberships: {
        Row: {
          client_id: string
          created_at: string
          end_date: string
          grace_days: number
          gym_id: string
          id: string
          plan_id: string | null
          price_cents: number | null
          start_date: string
          status: Database["public"]["Enums"]["membership_status"]
          total_days: number
          updated_at: string
          used_days: number
        }
        Insert: {
          client_id: string
          created_at?: string
          end_date: string
          grace_days?: number
          gym_id: string
          id?: string
          plan_id?: string | null
          price_cents?: number | null
          start_date: string
          status?: Database["public"]["Enums"]["membership_status"]
          total_days: number
          updated_at?: string
          used_days?: number
        }
        Update: {
          client_id?: string
          created_at?: string
          end_date?: string
          grace_days?: number
          gym_id?: string
          id?: string
          plan_id?: string | null
          price_cents?: number | null
          start_date?: string
          status?: Database["public"]["Enums"]["membership_status"]
          total_days?: number
          updated_at?: string
          used_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "memberships_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      // Escrito a mano (migración 045), como se hizo con finance_entries: se
      // regenera por MCP cuando la migración quede aplicada.
      muscle_groups: {
        Row: {
          created_at: string
          gym_id: string
          id: string
          is_active: boolean
          key: string
          label: string
          position: number
        }
        Insert: {
          created_at?: string
          gym_id: string
          id?: string
          is_active?: boolean
          key: string
          label: string
          position?: number
        }
        Update: {
          created_at?: string
          gym_id?: string
          id?: string
          is_active?: boolean
          key?: string
          label?: string
          position?: number
        }
        Relationships: []
      }
      entry_pin_changes: {
        Row: { client_id: string; created_at: string; id: string; ok: boolean }
        Insert: { client_id: string; created_at?: string; id?: string; ok: boolean }
        Update: { client_id?: string; created_at?: string; id?: string; ok?: boolean }
        Relationships: []
      }
      gym_kiosk: {
        Row: {
          code: string
          gym_id: string
          updated_at: string
        }
        Insert: {
          code: string
          gym_id: string
          updated_at?: string
        }
        Update: {
          code?: string
          gym_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gym_kiosk_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: true
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      turnstile_events: {
        Row: {
          client_id: string | null
          created_at: string
          gym_id: string
          id: string
          offline: boolean
          offline_id: string | null
          opened: boolean
          result: string
          sync_result: string | null
          source: string
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          gym_id: string
          id?: string
          offline?: boolean
          offline_id?: string | null
          opened?: boolean
          result: string
          source: string
          sync_result?: string | null
        }
        Update: {
          client_id?: string | null
          created_at?: string
          gym_id?: string
          id?: string
          offline?: boolean
          offline_id?: string | null
          opened?: boolean
          result?: string
          source?: string
          sync_result?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "turnstile_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turnstile_events_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          ai_entidad: string | null
          ai_fecha_iso: string | null
          ai_monto: number | null
          ai_nombre: string | null
          ai_numero_destino: string | null
          ai_razon: string | null
          ai_referencia: string | null
          ai_valido: boolean | null
          amount_cents: number
          auto_aprobado: boolean
          client_id: string
          client_request_id: string | null
          created_at: string
          gym_id: string
          id: string
          imagen_hash: string | null
          imagen_phash: string | null
          membership_id: string | null
          method: Database["public"]["Enums"]["payment_method"]
          note: string | null
          occurred_at: string | null
          plan_id: string | null
          receipt_path: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
        }
        Insert: {
          ai_entidad?: string | null
          ai_fecha_iso?: string | null
          ai_monto?: number | null
          ai_nombre?: string | null
          ai_numero_destino?: string | null
          ai_razon?: string | null
          ai_referencia?: string | null
          ai_valido?: boolean | null
          amount_cents: number
          auto_aprobado?: boolean
          client_id: string
          client_request_id?: string | null
          created_at?: string
          gym_id: string
          id?: string
          imagen_hash?: string | null
          imagen_phash?: string | null
          membership_id?: string | null
          method?: Database["public"]["Enums"]["payment_method"]
          note?: string | null
          occurred_at?: string | null
          plan_id?: string | null
          receipt_path?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Update: {
          ai_entidad?: string | null
          ai_fecha_iso?: string | null
          ai_monto?: number | null
          ai_nombre?: string | null
          ai_numero_destino?: string | null
          ai_razon?: string | null
          ai_referencia?: string | null
          ai_valido?: boolean | null
          amount_cents?: number
          auto_aprobado?: boolean
          client_id?: string
          client_request_id?: string | null
          created_at?: string
          gym_id?: string
          id?: string
          imagen_hash?: string | null
          imagen_phash?: string | null
          membership_id?: string | null
          method?: Database["public"]["Enums"]["payment_method"]
          note?: string | null
          occurred_at?: string | null
          plan_id?: string | null
          receipt_path?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          created_at: string
          currency: string
          days: number
          duration_days: number
          gym_id: string
          id: string
          is_active: boolean
          name: string
          price_cents: number
          updated_at: string
          visible_to_clients: boolean
        }
        Insert: {
          created_at?: string
          currency?: string
          days: number
          duration_days?: number
          gym_id: string
          id?: string
          is_active?: boolean
          name: string
          price_cents: number
          updated_at?: string
          visible_to_clients?: boolean
        }
        Update: {
          created_at?: string
          currency?: string
          days?: number
          duration_days?: number
          gym_id?: string
          id?: string
          is_active?: boolean
          name?: string
          price_cents?: number
          updated_at?: string
          visible_to_clients?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "plans_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          gym_id: string
          id: string
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          gym_id: string
          id: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          gym_id?: string
          id?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      progress_goals: {
        Row: {
          client_id: string
          created_at: string
          created_by: string
          end_date: string | null
          goal_type: string
          gym_id: string
          id: string
          start_date: string
          status: string
          target_attendance_days: number | null
          target_weight_kg: number | null
          updated_at: string
        }
        Insert: {
          client_id: string
          created_at?: string
          created_by?: string
          end_date?: string | null
          goal_type: string
          gym_id: string
          id?: string
          start_date?: string
          status?: string
          target_attendance_days?: number | null
          target_weight_kg?: number | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string
          end_date?: string | null
          goal_type?: string
          gym_id?: string
          id?: string
          start_date?: string
          status?: string
          target_attendance_days?: number | null
          target_weight_kg?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "progress_goals_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "progress_goals_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      progress_records: {
        Row: {
          abdomen_cm: number | null
          arm_cm: number | null
          bmi: number | null
          chest_cm: number | null
          client_id: string
          created_at: string
          created_by: string
          gym_id: string
          height_cm: number | null
          hip_cm: number | null
          id: string
          leg_cm: number | null
          measured_date: string
          measurements: Json | null
          note: string | null
          recorded_at: string
          waist_cm: number | null
          weight_kg: number | null
        }
        Insert: {
          abdomen_cm?: number | null
          arm_cm?: number | null
          bmi?: number | null
          chest_cm?: number | null
          client_id: string
          created_at?: string
          created_by?: string
          gym_id: string
          height_cm?: number | null
          hip_cm?: number | null
          id?: string
          leg_cm?: number | null
          measured_date?: string
          measurements?: Json | null
          note?: string | null
          recorded_at?: string
          waist_cm?: number | null
          weight_kg?: number | null
        }
        Update: {
          abdomen_cm?: number | null
          arm_cm?: number | null
          bmi?: number | null
          chest_cm?: number | null
          client_id?: string
          created_at?: string
          created_by?: string
          gym_id?: string
          height_cm?: number | null
          hip_cm?: number | null
          id?: string
          leg_cm?: number | null
          measured_date?: string
          measurements?: Json | null
          note?: string | null
          recorded_at?: string
          waist_cm?: number | null
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "progress_records_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "progress_records_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      receipt_verdicts: {
        Row: {
          client_id: string
          expires_at: string
          id: string
          imagen_hash: string
          veredicto: Json
        }
        Insert: {
          client_id: string
          expires_at?: string
          id?: string
          imagen_hash: string
          veredicto: Json
        }
        Update: {
          client_id?: string
          expires_at?: string
          id?: string
          imagen_hash?: string
          veredicto?: Json
        }
        Relationships: [
          {
            foreignKeyName: "receipt_verdicts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      template_block_exercises: {
        Row: {
          duration_seconds: number | null
          exercise_id: string
          id: string
          notes: string | null
          position: number
          reps: number | null
          rest_seconds: number | null
          sets: number | null
          suggested_weight: string | null
          template_block_id: string
        }
        Insert: {
          duration_seconds?: number | null
          exercise_id: string
          id?: string
          notes?: string | null
          position?: number
          reps?: number | null
          rest_seconds?: number | null
          sets?: number | null
          suggested_weight?: string | null
          template_block_id: string
        }
        Update: {
          duration_seconds?: number | null
          exercise_id?: string
          id?: string
          notes?: string | null
          position?: number
          reps?: number | null
          rest_seconds?: number | null
          sets?: number | null
          suggested_weight?: string | null
          template_block_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "template_block_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "template_block_exercises_template_block_id_fkey"
            columns: ["template_block_id"]
            isOneToOne: false
            referencedRelation: "template_blocks"
            referencedColumns: ["id"]
          },
        ]
      }
      template_blocks: {
        Row: {
          id: string
          position: number
          template_id: string
          title: string
        }
        Insert: {
          id?: string
          position?: number
          template_id: string
          title: string
        }
        Update: {
          id?: string
          position?: number
          template_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "template_blocks_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "class_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      training_routine_blocks: {
        Row: {
          id: string
          position: number
          routine_day_id: string
          title: string
        }
        Insert: {
          id?: string
          position?: number
          routine_day_id: string
          title: string
        }
        Update: {
          id?: string
          position?: number
          routine_day_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "routine_template_blocks_template_day_id_fkey"
            columns: ["routine_day_id"]
            isOneToOne: false
            referencedRelation: "training_routine_days"
            referencedColumns: ["id"]
          },
        ]
      }
      training_routine_days: {
        Row: {
          id: string
          position: number
          routine_id: string
          title: string
          weekday: string | null
        }
        Insert: {
          id?: string
          position?: number
          routine_id: string
          title: string
          weekday?: string | null
        }
        Update: {
          id?: string
          position?: number
          routine_id?: string
          title?: string
          weekday?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "routine_template_days_template_id_fkey"
            columns: ["routine_id"]
            isOneToOne: false
            referencedRelation: "training_routines"
            referencedColumns: ["id"]
          },
        ]
      }
      training_routine_exercises: {
        Row: {
          block_id: string
          duration_seconds: number | null
          exercise_id: string
          id: string
          notes: string | null
          position: number
          reps: number | null
          rest_seconds: number | null
          sets: number | null
          suggested_weight: string | null
        }
        Insert: {
          block_id: string
          duration_seconds?: number | null
          exercise_id: string
          id?: string
          notes?: string | null
          position?: number
          reps?: number | null
          rest_seconds?: number | null
          sets?: number | null
          suggested_weight?: string | null
        }
        Update: {
          block_id?: string
          duration_seconds?: number | null
          exercise_id?: string
          id?: string
          notes?: string | null
          position?: number
          reps?: number | null
          rest_seconds?: number | null
          sets?: number | null
          suggested_weight?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "routine_template_block_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "routine_template_block_exercises_template_block_id_fkey"
            columns: ["block_id"]
            isOneToOne: false
            referencedRelation: "training_routine_blocks"
            referencedColumns: ["id"]
          },
        ]
      }
      training_routines: {
        Row: {
          created_at: string
          custom_goal: string | null
          days_per_week: number | null
          description: string | null
          goal: string | null
          gym_id: string
          id: string
          is_active: boolean
          is_public: boolean
          level: string | null
          name: string
          notes: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          custom_goal?: string | null
          days_per_week?: number | null
          description?: string | null
          goal?: string | null
          gym_id: string
          id?: string
          is_active?: boolean
          is_public?: boolean
          level?: string | null
          name: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          custom_goal?: string | null
          days_per_week?: number | null
          description?: string | null
          goal?: string | null
          gym_id?: string
          id?: string
          is_active?: boolean
          is_public?: boolean
          level?: string | null
          name?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "routine_templates_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_client_invitation: { Args: { p_token: string }; Returns: Json }
      set_attendance_for_date: {
        Args: {
          p_attended: boolean
          p_client_id: string
          p_date: string
          p_gym_id: string
          p_membership_id: string
        }
        Returns: Json
      }
      add_client_debt: {
        Args: {
          p_amount_cents: number
          p_client_id: string
          p_request_id: string
        }
        Returns: Json
      }
      admin_client_debts: {
        Args: { p_client_ids: string[] }
        Returns: {
          amount_cents: number
          client_id: string
          id: string
        }[]
      }
      admin_gym_debts: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_cents: number
          client_id: string
          id: string
        }[]
      }
      admin_search_clients: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_status?: string
          p_today?: string
        }
        Returns: {
          auto_aprobacion: boolean
          comprobante_bloqueado: boolean
          email: string
          full_name: string
          id: string
          membership: Json
          total_count: number
        }[]
      }
      apply_membership_purchase: {
        Args: {
          p_client_id: string
          p_duration_days: number
          p_grace_days: number
          p_gym_id: string
          p_plan_id: string
          p_price_cents: number
          p_start_date: string
          p_total_days: number
        }
        Returns: string
      }
      approve_payment: {
        Args: {
          p_duration_days?: number
          p_payment_id: string
          p_total_days?: number
        }
        Returns: Json
      }
      auth_email_owner: { Args: { p_email: string }; Returns: string }
      client_account_is_claimable: {
        Args: { p_client_id: string }
        Returns: boolean
      }
      client_has_history: { Args: { p_client_id: string }; Returns: boolean }
      create_and_approve_cash_payment: {
        Args: {
          p_amount_cents: number
          p_client_id: string
          p_client_request_id?: string
          p_duration_days?: number
          p_method: string
          p_occurred_at?: string
          p_plan_id?: string
          p_total_days?: number
        }
        Returns: Json
      }
      create_client_invitation: {
        Args: {
          p_client_id: string
          p_token_hash: string
          p_ttl_hours?: number
        }
        Returns: Json
      }
      create_unpaid_plan: {
        Args: {
          p_amount_cents: number
          p_client_id: string
          p_duration_days: number
          p_plan_id?: string
          p_request_id: string
          p_total_days: number
        }
        Returns: Json
      }
      current_gym_id: { Args: never; Returns: string }
      current_user_has_password: { Args: never; Returns: boolean }
      eligible_days_elapsed: {
        Args: { p_days_per_week: number; p_start: string; p_today: string }
        Returns: number
      }
      is_admin: { Args: never; Returns: boolean }
      membership_effective_status: {
        Args: {
          m: Database["public"]["Tables"]["memberships"]["Row"]
          p_today: string
        }
        Returns: Database["public"]["Enums"]["membership_status"]
      }
      process_check_in: { Args: { p_gym_token: string }; Returns: Json }
      check_in_client: {
        Args: { p_client_id: string; p_source: string }
        Returns: Json
      }
      check_in_client_at: {
        Args: { p_at: string; p_client_id: string; p_source: string }
        Returns: Json
      }
      process_client_check_in: { Args: never; Returns: Json }
      reject_payment: {
        Args: { p_note?: string; p_payment_id: string }
        Returns: Json
      }
      settle_client_debt: {
        Args: { p_debt_id: string; p_method: string }
        Returns: Json
      }
      unaccent: { Args: { "": string }; Returns: string }
    }
    Enums: {
      membership_status:
        | "active"
        | "grace"
        | "exhausted"
        | "expired"
        | "cancelled"
      payment_method: "cash" | "transfer" | "nequi" | "daviplata" | "other"
      payment_status: "pending" | "approved" | "rejected"
      user_role: "admin" | "client"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      membership_status: [
        "active",
        "grace",
        "exhausted",
        "expired",
        "cancelled",
      ],
      payment_method: ["cash", "transfer", "nequi", "daviplata", "other"],
      payment_status: ["pending", "approved", "rejected"],
      user_role: ["admin", "client"],
    },
  },
} as const
