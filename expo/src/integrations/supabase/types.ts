/* eslint-disable */
// AUTO-GENERATED — DO NOT EDIT
// Run migrations to regenerate.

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
      paper_orders: {
        Row: {
          created_at: string | null
          currency: string
          expiry_label: string
          expiry_timestamp: number
          id: string
          instrument_name: string
          option_type: string
          order_kind: string
          quantity: number
          side: string
          strike: number
          trigger_price: number
          user_id: string
        }
        Insert: {
          created_at?: string | null
          currency: string
          expiry_label: string
          expiry_timestamp: number
          id: string
          instrument_name: string
          option_type: string
          order_kind: string
          quantity: number
          side: string
          strike: number
          trigger_price: number
          user_id: string
        }
        Update: {
          created_at?: string | null
          currency?: string
          expiry_label?: string
          expiry_timestamp?: number
          id?: string
          instrument_name?: string
          option_type?: string
          order_kind?: string
          quantity?: number
          side?: string
          strike?: number
          trigger_price?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paper_orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      paper_portfolio: {
        Row: {
          balance: number
          created_at: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          balance?: number
          created_at?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paper_portfolio_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      paper_positions: {
        Row: {
          created_at: string | null
          currency: string
          current_mark_price: number | null
          entry_price: number
          expiry_label: string
          expiry_timestamp: number
          id: string
          instrument_name: string
          opened_at: number
          option_type: string
          quantity: number
          side: string
          strike: number
          user_id: string
        }
        Insert: {
          created_at?: string | null
          currency: string
          current_mark_price?: number | null
          entry_price: number
          expiry_label: string
          expiry_timestamp: number
          id: string
          instrument_name: string
          opened_at: number
          option_type: string
          quantity: number
          side: string
          strike: number
          user_id: string
        }
        Update: {
          created_at?: string | null
          currency?: string
          current_mark_price?: number | null
          entry_price?: number
          expiry_label?: string
          expiry_timestamp?: number
          id?: string
          instrument_name?: string
          opened_at?: number
          option_type?: string
          quantity?: number
          side?: string
          strike?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paper_positions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      paper_trades: {
        Row: {
          action: string
          created_at: string | null
          currency: string
          expiry_label: string
          id: string
          instrument_name: string
          option_type: string
          price: number
          quantity: number
          side: string
          strike: number
          timestamp: number
          user_id: string
        }
        Insert: {
          action: string
          created_at?: string | null
          currency: string
          expiry_label: string
          id: string
          instrument_name: string
          option_type: string
          price: number
          quantity: number
          side: string
          strike: number
          timestamp: number
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string | null
          currency?: string
          expiry_label?: string
          id?: string
          instrument_name?: string
          option_type?: string
          price?: number
          quantity?: number
          side?: string
          strike?: number
          timestamp?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paper_trades_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          email: string | null
          id: string
          name: string | null
          updated_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          email?: string | null
          id: string
          name?: string | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          name?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      users: {
        Row: {
          country: string | null
          created_at: string
          dob: string | null
          email: string
          full_name: string
          id: string
          mobile: string | null
          password_hash: string
          profile_name: string
          salt: string
          subscription_status: string
          trial_expires_at: string | null
          username: string
        }
        Insert: {
          country?: string | null
          created_at?: string
          dob?: string | null
          email: string
          full_name: string
          id?: string
          mobile?: string | null
          password_hash: string
          profile_name: string
          salt: string
          subscription_status?: string
          trial_expires_at?: string | null
          username: string
        }
        Update: {
          country?: string | null
          created_at?: string
          dob?: string | null
          email?: string
          full_name?: string
          id?: string
          mobile?: string | null
          password_hash?: string
          profile_name?: string
          salt?: string
          subscription_status?: string
          trial_expires_at?: string | null
          username?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      user_id: { Args: never; Returns: string }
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
