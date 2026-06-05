export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_announcements: {
        Row: {
          active: boolean
          author_id: string | null
          created_at: string
          id: string
          message: string
          title: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          author_id?: string | null
          created_at?: string
          id?: string
          message: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          author_id?: string | null
          created_at?: string
          id?: string
          message?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string | null
          value: string
        }
        Insert: {
          key: string
          updated_at?: string | null
          value: string
        }
        Update: {
          key?: string
          updated_at?: string | null
          value?: string
        }
        Relationships: []
      }
      bible_favorites: {
        Row: {
          abbrev: string
          book_name: string
          chapter: number
          created_at: string
          id: string
          kind: string
          note: string | null
          number: number | null
          text_snippet: string | null
          user_id: string
          version: string
        }
        Insert: {
          abbrev: string
          book_name: string
          chapter: number
          created_at?: string
          id?: string
          kind: string
          note?: string | null
          number?: number | null
          text_snippet?: string | null
          user_id: string
          version: string
        }
        Update: {
          abbrev?: string
          book_name?: string
          chapter?: number
          created_at?: string
          id?: string
          kind?: string
          note?: string | null
          number?: number | null
          text_snippet?: string | null
          user_id?: string
          version?: string
        }
        Relationships: []
      }
      bible_highlights: {
        Row: {
          abbrev: string
          book_name: string
          chapter: number
          color: string
          created_at: string
          end_offset: number
          id: string
          note: string | null
          selected_text: string
          start_offset: number
          updated_at: string
          user_id: string
          verse_number: number
          version: string
        }
        Insert: {
          abbrev: string
          book_name: string
          chapter: number
          color: string
          created_at?: string
          end_offset: number
          id?: string
          note?: string | null
          selected_text: string
          start_offset: number
          updated_at?: string
          user_id: string
          verse_number: number
          version: string
        }
        Update: {
          abbrev?: string
          book_name?: string
          chapter?: number
          color?: string
          created_at?: string
          end_offset?: number
          id?: string
          note?: string | null
          selected_text?: string
          start_offset?: number
          updated_at?: string
          user_id?: string
          verse_number?: number
          version?: string
        }
        Relationships: []
      }
      churches: {
        Row: {
          created_at: string | null
          id: string
          name: string
          short_name: string | null
          slug: string
          sort_order: number | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          name: string
          short_name?: string | null
          slug: string
          sort_order?: number | null
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string
          short_name?: string | null
          slug?: string
          sort_order?: number | null
        }
        Relationships: []
      }
      community_comments: {
        Row: {
          author_id: string | null
          content: string
          created_at: string
          deleted_at: string | null
          id: string
          post_id: string
        }
        Insert: {
          author_id?: string | null
          content: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          post_id: string
        }
        Update: {
          author_id?: string | null
          content?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_likes: {
        Row: {
          created_at: string
          id: string
          target_id: string
          target_type: Database["public"]["Enums"]["like_target"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          target_id: string
          target_type: Database["public"]["Enums"]["like_target"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          target_id?: string
          target_type?: Database["public"]["Enums"]["like_target"]
          user_id?: string
        }
        Relationships: []
      }
      community_posts: {
        Row: {
          author_id: string | null
          category: Database["public"]["Enums"]["community_category"]
          content: string
          created_at: string
          deleted_at: string | null
          id: string
          is_anonymous: boolean
        }
        Insert: {
          author_id?: string | null
          category?: Database["public"]["Enums"]["community_category"]
          content: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_anonymous?: boolean
        }
        Update: {
          author_id?: string | null
          category?: Database["public"]["Enums"]["community_category"]
          content?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_anonymous?: boolean
        }
        Relationships: []
      }
      community_reports: {
        Row: {
          created_at: string
          id: string
          reason: string
          reporter_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["report_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["like_target"]
        }
        Insert: {
          created_at?: string
          id?: string
          reason: string
          reporter_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["like_target"]
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          reporter_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          target_id?: string
          target_type?: Database["public"]["Enums"]["like_target"]
        }
        Relationships: []
      }
      documentos_links: {
        Row: {
          church_id: string
          church_name: string | null
          created_at: string
          document_id: string | null
          drive_link: string
          id: string
          title: string | null
          updated_at: string
        }
        Insert: {
          church_id: string
          church_name?: string | null
          created_at?: string
          document_id?: string | null
          drive_link: string
          id?: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          church_id?: string
          church_name?: string | null
          created_at?: string
          document_id?: string | null
          drive_link?: string
          id?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "documentos_links_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: true
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_links_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          church_id: string | null
          created_at: string
          description: string | null
          drive_file_id: string
          drive_link: string
          file_name: string
          id: string
          mime_type: string | null
          size_bytes: number | null
          title: string
          uploaded_by: string | null
        }
        Insert: {
          church_id?: string | null
          created_at?: string
          description?: string | null
          drive_file_id: string
          drive_link: string
          file_name: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          title: string
          uploaded_by?: string | null
        }
        Update: {
          church_id?: string | null
          created_at?: string
          description?: string | null
          drive_file_id?: string
          drive_link?: string
          file_name?: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          title?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      lembretes: {
        Row: {
          alvo_link: string | null
          church_id: string | null
          comunidade: string | null
          created_at: string
          evento: string
          horario: string | null
          id: string
          lembrete_enviado: boolean
          nome: string | null
          reserva_id: string | null
          slot_id: string | null
          whatsapp: string | null
        }
        Insert: {
          alvo_link?: string | null
          church_id?: string | null
          comunidade?: string | null
          created_at?: string
          evento?: string
          horario?: string | null
          id?: string
          lembrete_enviado?: boolean
          nome?: string | null
          reserva_id?: string | null
          slot_id?: string | null
          whatsapp?: string | null
        }
        Update: {
          alvo_link?: string | null
          church_id?: string | null
          comunidade?: string | null
          created_at?: string
          evento?: string
          horario?: string | null
          id?: string
          lembrete_enviado?: boolean
          nome?: string | null
          reserva_id?: string | null
          slot_id?: string | null
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lembretes_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lembretes_reserva_id_fkey"
            columns: ["reserva_id"]
            isOneToOne: true
            referencedRelation: "slot_reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lembretes_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "prayer_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      mobilization_alerts: {
        Row: {
          author_id: string | null
          created_at: string
          empty_slot_indexes: number[]
          id: string
          message: string
        }
        Insert: {
          author_id?: string | null
          created_at?: string
          empty_slot_indexes?: number[]
          id?: string
          message: string
        }
        Update: {
          author_id?: string | null
          created_at?: string
          empty_slot_indexes?: number[]
          id?: string
          message?: string
        }
        Relationships: []
      }
      mobilization_comments: {
        Row: {
          alert_id: string
          created_at: string
          id: string
          name: string
          text: string
          user_id: string
        }
        Insert: {
          alert_id: string
          created_at?: string
          id?: string
          name: string
          text: string
          user_id: string
        }
        Update: {
          alert_id?: string
          created_at?: string
          id?: string
          name?: string
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mobilization_comments_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "mobilization_alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      mobilization_likes: {
        Row: {
          alert_id: string
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          alert_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          alert_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mobilization_likes_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "mobilization_alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      mural_likes: {
        Row: {
          created_at: string
          id: string
          slot_index: number
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          slot_index: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          slot_index?: number
          user_id?: string
        }
        Relationships: []
      }
      mural_message_likes: {
        Row: {
          created_at: string
          id: string
          message_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mural_message_likes_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "mural_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      mural_messages: {
        Row: {
          avatar_url: string | null
          created_at: string
          id: string
          name: string
          slot_index: number
          text: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          id?: string
          name: string
          slot_index: number
          text: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          id?: string
          name?: string
          slot_index?: number
          text?: string
          user_id?: string
        }
        Relationships: []
      }
      prayer_logs: {
        Row: {
          id: string
          prayed_at: string
          slot_id: string | null
          user_id: string
        }
        Insert: {
          id?: string
          prayed_at?: string
          slot_id?: string | null
          user_id: string
        }
        Update: {
          id?: string
          prayed_at?: string
          slot_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prayer_logs_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "prayer_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      prayer_request_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          request_id: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          request_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          request_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prayer_request_comments_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "prayer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      prayer_request_likes: {
        Row: {
          created_at: string
          id: string
          request_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          request_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          request_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prayer_request_likes_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "prayer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      prayer_requests: {
        Row: {
          author_id: string | null
          category: Database["public"]["Enums"]["request_category"]
          created_at: string
          description: string
          id: string
          is_anonymous: boolean
          is_pinned: boolean
          title: string
        }
        Insert: {
          author_id?: string | null
          category?: Database["public"]["Enums"]["request_category"]
          created_at?: string
          description: string
          id?: string
          is_anonymous?: boolean
          is_pinned?: boolean
          title: string
        }
        Update: {
          author_id?: string | null
          category?: Database["public"]["Enums"]["request_category"]
          created_at?: string
          description?: string
          id?: string
          is_anonymous?: boolean
          is_pinned?: boolean
          title?: string
        }
        Relationships: []
      }
      prayer_settings: {
        Row: {
          id: string
          slot_duration_minutes: number
          updated_at: string
          updated_by: string | null
          whatsapp_reminder_enabled: boolean
          whatsapp_reminder_template: string | null
        }
        Insert: {
          id?: string
          slot_duration_minutes?: number
          updated_at?: string
          updated_by?: string | null
          whatsapp_reminder_enabled?: boolean
          whatsapp_reminder_template?: string | null
        }
        Update: {
          id?: string
          slot_duration_minutes?: number
          updated_at?: string
          updated_by?: string | null
          whatsapp_reminder_enabled?: boolean
          whatsapp_reminder_template?: string | null
        }
        Relationships: []
      }
      prayer_slots: {
        Row: {
          id: string
          slot_index: number
          start_minutes: number
        }
        Insert: {
          id?: string
          slot_index: number
          start_minutes: number
        }
        Update: {
          id?: string
          slot_index?: number
          start_minutes?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          church_id: string | null
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
          timezone: string
          video_preference: string
        }
        Insert: {
          avatar_url?: string | null
          church_id?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
          timezone?: string
          video_preference?: string
        }
        Update: {
          avatar_url?: string | null
          church_id?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          timezone?: string
          video_preference?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      request_supporters: {
        Row: {
          created_at: string
          request_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          request_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          request_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "request_supporters_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "prayer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      slot_reservations: {
        Row: {
          created_at: string
          id: string
          recurring: boolean
          slot_id: string
          user_id: string
          weekday: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          recurring?: boolean
          slot_id: string
          user_id: string
          weekday?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          recurring?: boolean
          slot_id?: string
          user_id?: string
          weekday?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "slot_reservations_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "prayer_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          church_id: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          church_id?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          church_id?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_reminders_sent: {
        Row: {
          for_date: string
          id: string
          sent_at: string
          slot_id: string
          user_id: string
        }
        Insert: {
          for_date: string
          id?: string
          sent_at?: string
          slot_id: string
          user_id: string
        }
        Update: {
          for_date?: string
          id?: string
          sent_at?: string
          slot_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_reminders_sent_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "prayer_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_sessions: {
        Row: {
          connected_at: string | null
          created_at: string
          id: string
          instance_name: string
          phone_number: string | null
          status: string
          updated_at: string
        }
        Insert: {
          connected_at?: string | null
          created_at?: string
          id?: string
          instance_name?: string
          phone_number?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          connected_at?: string | null
          created_at?: string
          id?: string
          instance_name?: string
          phone_number?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      prayed_slots_public: {
        Row: {
          prayed_at: string | null
          slot_id: string | null
        }
        Insert: {
          prayed_at?: string | null
          slot_id?: string | null
        }
        Update: {
          prayed_at?: string | null
          slot_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prayer_logs_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "prayer_slots"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      bootstrap_fixed_admin: { Args: never; Returns: undefined }
      get_sample_reservation_for_webhook: { Args: never; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      send_all_reservations_to_webhook: { Args: never; Returns: number }
      utc_date: { Args: { ts: string }; Returns: string }
    }
    Enums: {
      app_role: "admin" | "leader" | "intercessor"
      community_category:
        | "Testemunho"
        | "Reflexão"
        | "Aviso"
        | "Versículo"
        | "Gratidão"
        | "Outro"
      like_target: "post" | "comment"
      report_status: "open" | "resolved" | "ignored"
      request_category:
        | "Saúde"
        | "Família"
        | "Trabalho"
        | "Espiritual"
        | "Gratidão"
        | "Outro"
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

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "leader", "intercessor"],
      community_category: [
        "Testemunho",
        "Reflexão",
        "Aviso",
        "Versículo",
        "Gratidão",
        "Outro",
      ],
      like_target: ["post", "comment"],
      report_status: ["open", "resolved", "ignored"],
      request_category: [
        "Saúde",
        "Família",
        "Trabalho",
        "Espiritual",
        "Gratidão",
        "Outro",
      ],
    },
  },
} as const
