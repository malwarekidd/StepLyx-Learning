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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      curricula: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          owner_id: string
          source_file: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: NonNullable<Json>
          id?: string
          owner_id: string
          source_file: string
          title: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          owner_id?: string
          source_file?: string
          title?: string
        }
        Relationships: []
      }
      learner_stats: {
        Row: {
          answered_count: number
          correct_count: number
          last_active_date: string | null
          lessons_completed: number
          streak_best: number
          streak_current: number
          updated_at: string
          user_id: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          answered_count?: number
          correct_count?: number
          last_active_date?: string | null
          lessons_completed?: number
          streak_best?: number
          streak_current?: number
          updated_at?: string
          user_id: string
          xp?: number
        }
        Update: {
          answered_count?: number
          correct_count?: number
          last_active_date?: string | null
          lessons_completed?: number
          streak_best?: number
          streak_current?: number
          updated_at?: string
          user_id?: string
          xp?: number
        }
        Relationships: []
      }
      lesson_progress: {
        Row: {
          answered_total: number
          attempts: number
          best_score: number
          completed_at: string
          correct_total: number
          curriculum_key: string
          lesson_id: string
          lesson_title: string
          total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answered_total?: number
          attempts?: number
          best_score?: number
          completed_at?: string
          correct_total?: number
          curriculum_key: string
          lesson_id: string
          lesson_title?: string
          total?: number
          user_id: string
        }
        Update: {
          answered_total?: number
          attempts?: number
          best_score?: number
          completed_at?: string
          correct_total?: number
          curriculum_key?: string
          lesson_id?: string
          lesson_title?: string
          total?: number
          user_id?: string
        }
        Relationships: []
      }
      pdf_jobs: {
        Row: {
          created_at: string
          curriculum_id: string | null
          file_name: string
          id: string
          mode: string
          outline: NonNullable<Json>
          owner_id: string
          pages: number
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          curriculum_id?: string | null
          file_name: string
          id?: string
          mode: string
          outline: NonNullable<Json>
          owner_id: string
          pages: number
          status?: string
        }
        Update: {
          created_at?: string
          curriculum_id?: string | null
          file_name?: string
          id?: string
          mode?: string
          outline?: NonNullable<Json>
          owner_id?: string
          pages?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdf_jobs_curriculum_id_fkey"
            columns: ["curriculum_id"]
            isOneToOne: false
            referencedRelation: "curricula"
            referencedColumns: ["id"]
          },
        ]
      }
      pdf_parts: {
        Row: {
          created_at: string
          id: string
          job_id: string
          lease_until: string | null
          output: Json | null
          owner_id: string
          part_key: string
          payload: NonNullable<Json>
          state: string
          unit_index: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          job_id: string
          lease_until?: string | null
          output?: Json | null
          owner_id: string
          part_key: string
          payload: NonNullable<Json>
          state?: string
          unit_index: number
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string
          lease_until?: string | null
          output?: Json | null
          owner_id?: string
          part_key?: string
          payload?: NonNullable<Json>
          state?: string
          unit_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "pdf_parts_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "pdf_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active_curriculum_id: string | null
          avatar_url: string | null
          banner_url: string | null
          bio: string
          created_at: string
          display_name: string
          id: string
          nickname: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_curriculum_id?: string | null
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string
          created_at?: string
          display_name?: string
          id: string
          nickname?: string | null
          updated_at?: string
        }
        Update: {
          active_curriculum_id?: string | null
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string
          created_at?: string
          display_name?: string
          id?: string
          nickname?: string | null
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      commit_pdf_unit: {
        Args: {
          _index: number
          _job: string
          _owner: string
          _rules: Json
          _sections: Json
          _unit: Json
        }
        Returns: string
      }
      get_global_leaderboard: {
        Args: { _limit?: number }
        Returns: {
          accuracy: number
          avatar_url: string
          display_name: string
          lessons_completed: number
          streak: number
          user_id: string
          xp: number
        }[]
      }
      get_topic_leaderboard: {
        Args: {
          _curriculum_key: string
          _lesson_id: string
          _limit?: number
          _viewer: string
        }
        Returns: {
          accuracy: number
          attempts: number
          avatar_url: string
          best_score: number
          display_name: string
          total: number
          user_id: string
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
    Enums: {},
  },
} as const
