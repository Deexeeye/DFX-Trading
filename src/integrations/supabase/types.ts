export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      accounts: {
        Row: {
          account_type: string;
          broker: string | null;
          created_at: string;
          currency: string;
          current_balance: number;
          id: string;
          name: string;
          starting_balance: number;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          account_type?: string;
          broker?: string | null;
          created_at?: string;
          currency?: string;
          current_balance?: number;
          id?: string;
          name: string;
          starting_balance?: number;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          account_type?: string;
          broker?: string | null;
          created_at?: string;
          currency?: string;
          current_balance?: number;
          id?: string;
          name?: string;
          starting_balance?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      daily_journals: {
        Row: {
          confidence_level: number | null;
          created_at: string;
          daily_pnl: number | null;
          emotional_state: string | null;
          goals: string | null;
          id: string;
          journal_date: string;
          lessons: string | null;
          market_conditions: string | null;
          market_outlook: string | null;
          mistakes: string | null;
          notes: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          confidence_level?: number | null;
          created_at?: string;
          daily_pnl?: number | null;
          emotional_state?: string | null;
          goals?: string | null;
          id?: string;
          journal_date?: string;
          lessons?: string | null;
          market_conditions?: string | null;
          market_outlook?: string | null;
          mistakes?: string | null;
          notes?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          confidence_level?: number | null;
          created_at?: string;
          daily_pnl?: number | null;
          emotional_state?: string | null;
          goals?: string | null;
          id?: string;
          journal_date?: string;
          lessons?: string | null;
          market_conditions?: string | null;
          market_outlook?: string | null;
          mistakes?: string | null;
          notes?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      notes: {
        Row: {
          category: string | null;
          content: string | null;
          created_at: string;
          id: string;
          title: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          category?: string | null;
          content?: string | null;
          created_at?: string;
          id?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          category?: string | null;
          content?: string | null;
          created_at?: string;
          id?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          email: string | null;
          full_name: string | null;
          id: string;
          preferred_language: string;
          timezone: string | null;
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id: string;
          preferred_language?: string;
          timezone?: string | null;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id?: string;
          preferred_language?: string;
          timezone?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      trades: {
        Row: {
          account_id: string | null;
          created_at: string;
          direction: string;
          emotions: string | null;
          entry_price: number | null;
          entry_time: string | null;
          exit_price: number | null;
          exit_time: string | null;
          id: string;
          lessons: string | null;
          market: string | null;
          mistakes: string | null;
          notes: string | null;
          outcome: string | null;
          pnl: number;
          pnl_percentage: number | null;
          quantity: number | null;
          reward_amount: number | null;
          risk_amount: number | null;
          risk_reward_ratio: number | null;
          screenshot_url: string | null;
          session: string | null;
          setup: string | null;
          stop_loss: number | null;
          symbol: string;
          tags: string[];
          take_profit: number | null;
          timeframe: string | null;
          trade_date: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          account_id?: string | null;
          created_at?: string;
          direction?: string;
          emotions?: string | null;
          entry_price?: number | null;
          entry_time?: string | null;
          exit_price?: number | null;
          exit_time?: string | null;
          id?: string;
          lessons?: string | null;
          market?: string | null;
          mistakes?: string | null;
          notes?: string | null;
          outcome?: string | null;
          pnl?: number;
          pnl_percentage?: number | null;
          quantity?: number | null;
          reward_amount?: number | null;
          risk_amount?: number | null;
          risk_reward_ratio?: number | null;
          screenshot_url?: string | null;
          session?: string | null;
          setup?: string | null;
          stop_loss?: number | null;
          symbol: string;
          tags?: string[];
          take_profit?: number | null;
          timeframe?: string | null;
          trade_date?: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          account_id?: string | null;
          created_at?: string;
          direction?: string;
          emotions?: string | null;
          entry_price?: number | null;
          entry_time?: string | null;
          exit_price?: number | null;
          exit_time?: string | null;
          id?: string;
          lessons?: string | null;
          market?: string | null;
          mistakes?: string | null;
          notes?: string | null;
          outcome?: string | null;
          pnl?: number;
          pnl_percentage?: number | null;
          quantity?: number | null;
          reward_amount?: number | null;
          risk_amount?: number | null;
          risk_reward_ratio?: number | null;
          screenshot_url?: string | null;
          session?: string | null;
          setup?: string | null;
          stop_loss?: number | null;
          symbol?: string;
          tags?: string[];
          take_profit?: number | null;
          timeframe?: string | null;
          trade_date?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trades_account_id_fkey";
            columns: ["account_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
