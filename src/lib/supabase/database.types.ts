export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      allowance_entries: {
        Row: {
          amount: number;
          created_at: string;
          family_id: string;
          for_date: string | null;
          goal_id: string | null;
          id: string;
          legacy_id: number | null;
          profile_id: string;
          reason: string | null;
          source: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          family_id: string;
          for_date?: string | null;
          goal_id?: string | null;
          id?: string;
          legacy_id?: number | null;
          profile_id: string;
          reason?: string | null;
          source: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          family_id?: string;
          for_date?: string | null;
          goal_id?: string | null;
          id?: string;
          legacy_id?: number | null;
          profile_id?: string;
          reason?: string | null;
          source?: string;
        };
        Relationships: [
          {
            foreignKeyName: "allowance_entries_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "allowance_entries_goal_id_fkey";
            columns: ["goal_id"];
            isOneToOne: false;
            referencedRelation: "goals";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "allowance_entries_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      bonus_jobs: {
        Row: {
          active: boolean;
          claimed_by: string | null;
          created_at: string;
          family_id: string;
          icon: string;
          id: string;
          legacy_id: number | null;
          name: string;
          parent_note: string | null;
          pay: number;
          repeatable: boolean;
          status: string;
          time_estimate: string | null;
          updated_at: string;
          visible_to: string | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          claimed_by?: string | null;
          created_at?: string;
          family_id?: string;
          icon?: string;
          id?: string;
          legacy_id?: number | null;
          name: string;
          parent_note?: string | null;
          pay: number;
          repeatable?: boolean;
          status?: string;
          time_estimate?: string | null;
          updated_at?: string;
          visible_to?: string | null;
        };
        Update: {
          active?: boolean;
          claimed_by?: string | null;
          created_at?: string;
          family_id?: string;
          icon?: string;
          id?: string;
          legacy_id?: number | null;
          name?: string;
          parent_note?: string | null;
          pay?: number;
          repeatable?: boolean;
          status?: string;
          time_estimate?: string | null;
          updated_at?: string;
          visible_to?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "bonus_jobs_claimed_by_fkey";
            columns: ["claimed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bonus_jobs_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bonus_jobs_visible_to_fkey";
            columns: ["visible_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      budget_categories: {
        Row: {
          color: string;
          created_at: string;
          family_id: string;
          icon: string;
          id: string;
          key: string;
          label: string;
          sort_order: number;
          target_pct: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          color?: string;
          created_at?: string;
          family_id?: string;
          icon?: string;
          id?: string;
          key: string;
          label: string;
          sort_order?: number;
          target_pct?: number;
          updated_at?: string;
        };
        Update: {
          color?: string;
          created_at?: string;
          family_id?: string;
          icon?: string;
          id?: string;
          key?: string;
          label?: string;
          sort_order?: number;
          target_pct?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "budget_categories_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      budget_settings: {
        Row: {
          amount: number;
          anchor_date: string;
          created_at: string;
          cycle: string;
          family_id: string;
          goal: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount?: number;
          anchor_date?: string;
          created_at?: string;
          cycle?: string;
          family_id?: string;
          goal?: number;
          updated_at?: string;
        };
        Update: {
          amount?: number;
          anchor_date?: string;
          created_at?: string;
          cycle?: string;
          family_id?: string;
          goal?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "budget_settings_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: true;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      calendar_events: {
        Row: {
          arrive_early_max: number | null;
          arrive_early_min: number | null;
          created_at: string;
          detail: string | null;
          driver_id: string | null;
          end_date: string;
          family_id: string;
          id: string;
          kind: string;
          legacy_id: number | null;
          note: string | null;
          place_id: string | null;
          start_date: string;
          start_time: string | null;
          title: string;
          travel_max: number | null;
          travel_min: number | null;
          updated_at: string;
          who: string[];
        };
        ComputedFields: never;
        Insert: {
          arrive_early_max?: number | null;
          arrive_early_min?: number | null;
          created_at?: string;
          detail?: string | null;
          driver_id?: string | null;
          end_date: string;
          family_id?: string;
          id?: string;
          kind: string;
          legacy_id?: number | null;
          note?: string | null;
          place_id?: string | null;
          start_date: string;
          start_time?: string | null;
          title: string;
          travel_max?: number | null;
          travel_min?: number | null;
          updated_at?: string;
          who?: string[];
        };
        Update: {
          arrive_early_max?: number | null;
          arrive_early_min?: number | null;
          created_at?: string;
          detail?: string | null;
          driver_id?: string | null;
          end_date?: string;
          family_id?: string;
          id?: string;
          kind?: string;
          legacy_id?: number | null;
          note?: string | null;
          place_id?: string | null;
          start_date?: string;
          start_time?: string | null;
          title?: string;
          travel_max?: number | null;
          travel_min?: number | null;
          updated_at?: string;
          who?: string[];
        };
        Relationships: [
          {
            foreignKeyName: "calendar_events_driver_id_fkey";
            columns: ["driver_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "calendar_events_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "calendar_events_place_id_family_id_fkey";
            columns: ["place_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "calendar_places";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      calendar_places: {
        Row: {
          address: string | null;
          drive_minutes: number | null;
          family_id: string;
          id: string;
          legacy_id: number | null;
          name: string;
          notes: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          drive_minutes?: number | null;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          name: string;
          notes?: string | null;
        };
        Update: {
          address?: string | null;
          drive_minutes?: number | null;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          name?: string;
          notes?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "calendar_places_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      costco_receipts: {
        Row: {
          created_at: string;
          family_id: string;
          id: string;
          kind: string;
          receipt_date: string;
          total: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          family_id?: string;
          id?: string;
          kind?: string;
          receipt_date: string;
          total: number;
        };
        Update: {
          created_at?: string;
          family_id?: string;
          id?: string;
          kind?: string;
          receipt_date?: string;
          total?: number;
        };
        Relationships: [
          {
            foreignKeyName: "costco_receipts_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      exercise_assignments: {
        Row: {
          exercise_id: string;
          family_id: string;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          exercise_id: string;
          family_id?: string;
          profile_id: string;
        };
        Update: {
          exercise_id?: string;
          family_id?: string;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exercise_assignments_exercise_id_family_id_fkey";
            columns: ["exercise_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id", "family_id"];
          },
          {
            foreignKeyName: "exercise_assignments_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exercise_assignments_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      exercise_categories: {
        Row: {
          family_id: string;
          icon: string;
          key: string;
          label: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          family_id?: string;
          icon?: string;
          key: string;
          label: string;
          sort_order?: number;
        };
        Update: {
          family_id?: string;
          icon?: string;
          key?: string;
          label?: string;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "exercise_categories_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      exercise_logs: {
        Row: {
          amount: number | null;
          exercise_id: string;
          family_id: string;
          id: string;
          legacy_id: number | null;
          log_date: string;
          logged_at: string;
          minutes_earned: number;
          profile_id: string;
          target_after: number | null;
          target_before: number | null;
          together: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount?: number | null;
          exercise_id: string;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          log_date: string;
          logged_at?: string;
          minutes_earned: number;
          profile_id: string;
          target_after?: number | null;
          target_before?: number | null;
          together?: string | null;
        };
        Update: {
          amount?: number | null;
          exercise_id?: string;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          log_date?: string;
          logged_at?: string;
          minutes_earned?: number;
          profile_id?: string;
          target_after?: number | null;
          target_before?: number | null;
          together?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "exercise_logs_exercise_id_family_id_fkey";
            columns: ["exercise_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id", "family_id"];
          },
          {
            foreignKeyName: "exercise_logs_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exercise_logs_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      exercise_settings: {
        Row: {
          created_at: string;
          exercise_id: string;
          family_id: string;
          minutes: number | null;
          profile_id: string;
          target: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          exercise_id: string;
          family_id?: string;
          minutes?: number | null;
          profile_id: string;
          target?: number | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          exercise_id?: string;
          family_id?: string;
          minutes?: number | null;
          profile_id?: string;
          target?: number | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exercise_settings_exercise_id_family_id_fkey";
            columns: ["exercise_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id", "family_id"];
          },
          {
            foreignKeyName: "exercise_settings_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exercise_settings_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      exercises: {
        Row: {
          active: boolean;
          base_target: number;
          categories: string[];
          created_at: string;
          default_minutes: number;
          description: string;
          difficulty: string;
          family_id: string;
          icon: string;
          id: string;
          legacy_id: number | null;
          name: string;
          track_type: string;
          unit_label: string;
          updated_at: string;
          video_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          base_target?: number;
          categories?: string[];
          created_at?: string;
          default_minutes?: number;
          description?: string;
          difficulty?: string;
          family_id?: string;
          icon?: string;
          id?: string;
          legacy_id?: number | null;
          name: string;
          track_type?: string;
          unit_label?: string;
          updated_at?: string;
          video_url?: string | null;
        };
        Update: {
          active?: boolean;
          base_target?: number;
          categories?: string[];
          created_at?: string;
          default_minutes?: number;
          description?: string;
          difficulty?: string;
          family_id?: string;
          icon?: string;
          id?: string;
          legacy_id?: number | null;
          name?: string;
          track_type?: string;
          unit_label?: string;
          updated_at?: string;
          video_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "exercises_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      families: {
        Row: {
          created_at: string;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      finance_amount_history: {
        Row: {
          amount: number;
          bill_id: string | null;
          created_at: string;
          effective_date: string | null;
          family_id: string;
          id: string;
          income_id: string | null;
          legacy_id: number | null;
          note: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          bill_id?: string | null;
          created_at?: string;
          effective_date?: string | null;
          family_id?: string;
          id?: string;
          income_id?: string | null;
          legacy_id?: number | null;
          note?: string | null;
        };
        Update: {
          amount?: number;
          bill_id?: string | null;
          created_at?: string;
          effective_date?: string | null;
          family_id?: string;
          id?: string;
          income_id?: string | null;
          legacy_id?: number | null;
          note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "finance_amount_history_bill_id_family_id_fkey";
            columns: ["bill_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "finance_bills";
            referencedColumns: ["id", "family_id"];
          },
          {
            foreignKeyName: "finance_amount_history_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "finance_amount_history_income_id_family_id_fkey";
            columns: ["income_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "finance_incomes";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      finance_bills: {
        Row: {
          check_note: string | null;
          check_snooze_until: string | null;
          created_at: string;
          due_day: number;
          family_id: string;
          fund_id: string | null;
          icon: string;
          id: string;
          legacy_id: number | null;
          match_text: string | null;
          monthly: number;
          name: string;
          note: string | null;
          paid_on: string | null;
          sort_order: number;
          type: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          check_note?: string | null;
          check_snooze_until?: string | null;
          created_at?: string;
          due_day?: number;
          family_id?: string;
          fund_id?: string | null;
          icon?: string;
          id?: string;
          legacy_id?: number | null;
          match_text?: string | null;
          monthly?: number;
          name: string;
          note?: string | null;
          paid_on?: string | null;
          sort_order?: number;
          type?: string;
          updated_at?: string;
        };
        Update: {
          check_note?: string | null;
          check_snooze_until?: string | null;
          created_at?: string;
          due_day?: number;
          family_id?: string;
          fund_id?: string | null;
          icon?: string;
          id?: string;
          legacy_id?: number | null;
          match_text?: string | null;
          monthly?: number;
          name?: string;
          note?: string | null;
          paid_on?: string | null;
          sort_order?: number;
          type?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "finance_bills_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "finance_bills_fund_id_family_id_fkey";
            columns: ["fund_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "finance_funds";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      finance_card_moves: {
        Row: {
          amount: number;
          applied_at: string;
          description: string | null;
          family_id: string;
          move_date: string;
          move_key: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          applied_at?: string;
          description?: string | null;
          family_id?: string;
          move_date: string;
          move_key: string;
        };
        Update: {
          amount?: number;
          applied_at?: string;
          description?: string | null;
          family_id?: string;
          move_date?: string;
          move_key?: string;
        };
        Relationships: [
          {
            foreignKeyName: "finance_card_moves_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      finance_decisions: {
        Row: {
          created_at: string;
          estimated_cost: number | null;
          family_id: string;
          funding_source: string | null;
          id: string;
          legacy_id: number | null;
          name: string;
          note: string | null;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          estimated_cost?: number | null;
          family_id?: string;
          funding_source?: string | null;
          id?: string;
          legacy_id?: number | null;
          name: string;
          note?: string | null;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          estimated_cost?: number | null;
          family_id?: string;
          funding_source?: string | null;
          id?: string;
          legacy_id?: number | null;
          name?: string;
          note?: string | null;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "finance_decisions_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      finance_fund_inflows: {
        Row: {
          amount: number;
          anchor_date: string;
          created_at: string;
          family_id: string;
          frequency: string;
          fund_id: string;
          id: string;
          legacy_id: number | null;
          sort_order: number;
          source_name: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          anchor_date: string;
          created_at?: string;
          family_id?: string;
          frequency: string;
          fund_id: string;
          id?: string;
          legacy_id?: number | null;
          sort_order?: number;
          source_name: string;
        };
        Update: {
          amount?: number;
          anchor_date?: string;
          created_at?: string;
          family_id?: string;
          frequency?: string;
          fund_id?: string;
          id?: string;
          legacy_id?: number | null;
          sort_order?: number;
          source_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "finance_fund_inflows_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "finance_fund_inflows_fund_id_family_id_fkey";
            columns: ["fund_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "finance_funds";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      finance_fund_item_payments: {
        Row: {
          amount: number;
          created_at: string;
          family_id: string;
          fund_id: string;
          id: string;
          item_id: string | null;
          legacy_id: number | null;
          name: string;
          paid_on: string;
          season_due: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          family_id?: string;
          fund_id: string;
          id?: string;
          item_id?: string | null;
          legacy_id?: number | null;
          name: string;
          paid_on: string;
          season_due?: string | null;
        };
        Update: {
          amount?: number;
          created_at?: string;
          family_id?: string;
          fund_id?: string;
          id?: string;
          item_id?: string | null;
          legacy_id?: number | null;
          name?: string;
          paid_on?: string;
          season_due?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "finance_fund_item_payments_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "finance_fund_item_payments_fund_id_family_id_fkey";
            columns: ["fund_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "finance_funds";
            referencedColumns: ["id", "family_id"];
          },
          {
            foreignKeyName: "finance_fund_item_payments_item_id_family_id_fkey";
            columns: ["item_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "finance_fund_items";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      finance_fund_items: {
        Row: {
          amount: number;
          created_at: string;
          due_date: string | null;
          family_id: string;
          fund_id: string;
          id: string;
          legacy_id: number | null;
          name: string;
          paid_on: string | null;
          sort_order: number;
          updated_at: string;
          when_label: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount?: number;
          created_at?: string;
          due_date?: string | null;
          family_id?: string;
          fund_id: string;
          id?: string;
          legacy_id?: number | null;
          name: string;
          paid_on?: string | null;
          sort_order?: number;
          updated_at?: string;
          when_label?: string | null;
        };
        Update: {
          amount?: number;
          created_at?: string;
          due_date?: string | null;
          family_id?: string;
          fund_id?: string;
          id?: string;
          legacy_id?: number | null;
          name?: string;
          paid_on?: string | null;
          sort_order?: number;
          updated_at?: string;
          when_label?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "finance_fund_items_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "finance_fund_items_fund_id_family_id_fkey";
            columns: ["fund_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "finance_funds";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      finance_funds: {
        Row: {
          account_only: boolean;
          color: string;
          created_at: string;
          family_id: string;
          goal: number | null;
          icon: string;
          id: string;
          key: string;
          legacy_id: number | null;
          monthly: number;
          name: string;
          note: string | null;
          payday_confirmed: number | null;
          saved: number;
          sort_order: number;
          sub: string | null;
          tint: string;
          updated_at: string;
          ws_account_id: string | null;
          ws_account_number: string | null;
        };
        ComputedFields: never;
        Insert: {
          account_only?: boolean;
          color?: string;
          created_at?: string;
          family_id?: string;
          goal?: number | null;
          icon?: string;
          id?: string;
          key: string;
          legacy_id?: number | null;
          monthly?: number;
          name: string;
          note?: string | null;
          payday_confirmed?: number | null;
          saved?: number;
          sort_order?: number;
          sub?: string | null;
          tint?: string;
          updated_at?: string;
          ws_account_id?: string | null;
          ws_account_number?: string | null;
        };
        Update: {
          account_only?: boolean;
          color?: string;
          created_at?: string;
          family_id?: string;
          goal?: number | null;
          icon?: string;
          id?: string;
          key?: string;
          legacy_id?: number | null;
          monthly?: number;
          name?: string;
          note?: string | null;
          payday_confirmed?: number | null;
          saved?: number;
          sort_order?: number;
          sub?: string | null;
          tint?: string;
          updated_at?: string;
          ws_account_id?: string | null;
          ws_account_number?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "finance_funds_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      finance_incomes: {
        Row: {
          biweekly: number;
          color: string;
          created_at: string;
          family_id: string;
          id: string;
          initial: string;
          legacy_id: number | null;
          name: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          biweekly?: number;
          color?: string;
          created_at?: string;
          family_id?: string;
          id?: string;
          initial?: string;
          legacy_id?: number | null;
          name: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          biweekly?: number;
          color?: string;
          created_at?: string;
          family_id?: string;
          id?: string;
          initial?: string;
          legacy_id?: number | null;
          name?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "finance_incomes_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      finance_log: {
        Row: {
          amount: number;
          category: string;
          created_at: string;
          debited_fund_id: string | null;
          family_id: string;
          from_fund_id: string | null;
          icon: string;
          id: string;
          legacy_id: number | null;
          log_date: string;
          name: string;
          note: string | null;
          settled: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          category: string;
          created_at?: string;
          debited_fund_id?: string | null;
          family_id?: string;
          from_fund_id?: string | null;
          icon?: string;
          id?: string;
          legacy_id?: number | null;
          log_date?: string;
          name: string;
          note?: string | null;
          settled?: boolean;
          updated_at?: string;
        };
        Update: {
          amount?: number;
          category?: string;
          created_at?: string;
          debited_fund_id?: string | null;
          family_id?: string;
          from_fund_id?: string | null;
          icon?: string;
          id?: string;
          legacy_id?: number | null;
          log_date?: string;
          name?: string;
          note?: string | null;
          settled?: boolean;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "finance_log_debited_fund_id_family_id_fkey";
            columns: ["debited_fund_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "finance_funds";
            referencedColumns: ["id", "family_id"];
          },
          {
            foreignKeyName: "finance_log_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "finance_log_from_fund_id_family_id_fkey";
            columns: ["from_fund_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "finance_funds";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      finance_pending: {
        Row: {
          amount: number;
          category: string | null;
          created_at: string;
          description: string;
          family_id: string;
          id: string;
          legacy_id: number | null;
          log_date: string;
          source: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          category?: string | null;
          created_at?: string;
          description: string;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          log_date: string;
          source?: string | null;
          status?: string;
        };
        Update: {
          amount?: number;
          category?: string | null;
          created_at?: string;
          description?: string;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          log_date?: string;
          source?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "finance_pending_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      finance_sync_state: {
        Row: {
          family_id: string;
          key: string;
          value: string | null;
        };
        ComputedFields: never;
        Insert: {
          family_id?: string;
          key: string;
          value?: string | null;
        };
        Update: {
          family_id?: string;
          key?: string;
          value?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "finance_sync_state_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      finance_ws_moves: {
        Row: {
          account_id: string;
          amount: number;
          applied_at: string;
          description: string | null;
          family_id: string;
          fund_key: string;
          move_date: string;
          move_key: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          amount: number;
          applied_at?: string;
          description?: string | null;
          family_id?: string;
          fund_key: string;
          move_date: string;
          move_key: string;
        };
        Update: {
          account_id?: string;
          amount?: number;
          applied_at?: string;
          description?: string | null;
          family_id?: string;
          fund_key?: string;
          move_date?: string;
          move_key?: string;
        };
        Relationships: [
          {
            foreignKeyName: "finance_ws_moves_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      focus_notes: {
        Row: {
          area: string | null;
          body: string;
          created_at: string;
          family_id: string;
          id: string;
          kind: string;
          legacy_id: number | null;
          note_date: string;
          priority: string | null;
          profile_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          area?: string | null;
          body: string;
          created_at?: string;
          family_id?: string;
          id?: string;
          kind?: string;
          legacy_id?: number | null;
          note_date?: string;
          priority?: string | null;
          profile_id: string;
          status?: string;
        };
        Update: {
          area?: string | null;
          body?: string;
          created_at?: string;
          family_id?: string;
          id?: string;
          kind?: string;
          legacy_id?: number | null;
          note_date?: string;
          priority?: string | null;
          profile_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "focus_notes_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "focus_notes_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      foods: {
        Row: {
          added_sugar_g: number | null;
          basis_amount: number;
          basis_unit: string;
          brand: string | null;
          calcium_mg: number | null;
          calories: number | null;
          carbs_g: number | null;
          created_at: string;
          family_id: string;
          fat_g: number | null;
          fibre_g: number | null;
          g_per_cup: number | null;
          g_per_each: number | null;
          g_per_tbsp: number | null;
          g_per_tsp: number | null;
          id: string;
          iron_mg: number | null;
          legacy_id: number | null;
          name: string;
          notes: string | null;
          protein_g: number | null;
          sodium_mg: number | null;
          source: string;
          sugar_g: number | null;
          updated_at: string;
          veg_servings: number | null;
          vit_a_mcg: number | null;
          vit_c_mg: number | null;
          vit_d_mcg: number | null;
        };
        ComputedFields: never;
        Insert: {
          added_sugar_g?: number | null;
          basis_amount?: number;
          basis_unit?: string;
          brand?: string | null;
          calcium_mg?: number | null;
          calories?: number | null;
          carbs_g?: number | null;
          created_at?: string;
          family_id?: string;
          fat_g?: number | null;
          fibre_g?: number | null;
          g_per_cup?: number | null;
          g_per_each?: number | null;
          g_per_tbsp?: number | null;
          g_per_tsp?: number | null;
          id?: string;
          iron_mg?: number | null;
          legacy_id?: number | null;
          name: string;
          notes?: string | null;
          protein_g?: number | null;
          sodium_mg?: number | null;
          source?: string;
          sugar_g?: number | null;
          updated_at?: string;
          veg_servings?: number | null;
          vit_a_mcg?: number | null;
          vit_c_mg?: number | null;
          vit_d_mcg?: number | null;
        };
        Update: {
          added_sugar_g?: number | null;
          basis_amount?: number;
          basis_unit?: string;
          brand?: string | null;
          calcium_mg?: number | null;
          calories?: number | null;
          carbs_g?: number | null;
          created_at?: string;
          family_id?: string;
          fat_g?: number | null;
          fibre_g?: number | null;
          g_per_cup?: number | null;
          g_per_each?: number | null;
          g_per_tbsp?: number | null;
          g_per_tsp?: number | null;
          id?: string;
          iron_mg?: number | null;
          legacy_id?: number | null;
          name?: string;
          notes?: string | null;
          protein_g?: number | null;
          sodium_mg?: number | null;
          source?: string;
          sugar_g?: number | null;
          updated_at?: string;
          veg_servings?: number | null;
          vit_a_mcg?: number | null;
          vit_c_mg?: number | null;
          vit_d_mcg?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "foods_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      goal_completions: {
        Row: {
          created_at: string;
          done_on: string;
          family_id: string;
          goal_id: string;
          imported: boolean;
          minutes: number | null;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          done_on: string;
          family_id: string;
          goal_id: string;
          imported?: boolean;
          minutes?: number | null;
          profile_id: string;
        };
        Update: {
          created_at?: string;
          done_on?: string;
          family_id?: string;
          goal_id?: string;
          imported?: boolean;
          minutes?: number | null;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goal_completions_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "goal_completions_goal_id_family_id_fkey";
            columns: ["goal_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "goals";
            referencedColumns: ["id", "family_id"];
          },
          {
            foreignKeyName: "goal_completions_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      goalie_drills: {
        Row: {
          active: boolean;
          description: string | null;
          diagram: Json | null;
          family_id: string;
          focus: string | null;
          goalie_only: boolean;
          id: string;
          legacy_id: number | null;
          minutes: number;
          name: string;
          video_path: string | null;
          video_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          description?: string | null;
          diagram?: Json | null;
          family_id?: string;
          focus?: string | null;
          goalie_only?: boolean;
          id?: string;
          legacy_id?: number | null;
          minutes?: number;
          name: string;
          video_path?: string | null;
          video_url?: string | null;
        };
        Update: {
          active?: boolean;
          description?: string | null;
          diagram?: Json | null;
          family_id?: string;
          focus?: string | null;
          goalie_only?: boolean;
          id?: string;
          legacy_id?: number | null;
          minutes?: number;
          name?: string;
          video_path?: string | null;
          video_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "goalie_drills_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      goalie_resources: {
        Row: {
          created_at: string;
          family_id: string;
          id: string;
          legacy_id: number | null;
          notes: string | null;
          title: string;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          notes?: string | null;
          title: string;
          url: string;
        };
        Update: {
          created_at?: string;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          notes?: string | null;
          title?: string;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goalie_resources_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      goalie_session_drills: {
        Row: {
          drill_id: string;
          family_id: string;
          goalie_drill_id: string | null;
          id: string;
          minutes: number;
          session_id: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          drill_id: string;
          family_id?: string;
          goalie_drill_id?: string | null;
          id?: string;
          minutes?: number;
          session_id: string;
          sort_order?: number;
        };
        Update: {
          drill_id?: string;
          family_id?: string;
          goalie_drill_id?: string | null;
          id?: string;
          minutes?: number;
          session_id?: string;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "goalie_session_drills_drill_id_family_id_fkey";
            columns: ["drill_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "goalie_drills";
            referencedColumns: ["id", "family_id"];
          },
          {
            foreignKeyName: "goalie_session_drills_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "goalie_session_drills_goalie_drill_fkey";
            columns: ["goalie_drill_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "goalie_drills";
            referencedColumns: ["id", "family_id"];
          },
          {
            foreignKeyName: "goalie_session_drills_session_id_family_id_fkey";
            columns: ["session_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "goalie_sessions";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      goalie_sessions: {
        Row: {
          created_at: string;
          done: boolean;
          family_id: string;
          id: string;
          legacy_id: number | null;
          notes: string | null;
          profile_id: string | null;
          session_date: string;
          start_time: string | null;
          team: string | null;
          title: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          done?: boolean;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          notes?: string | null;
          profile_id?: string | null;
          session_date: string;
          start_time?: string | null;
          team?: string | null;
          title?: string | null;
        };
        Update: {
          created_at?: string;
          done?: boolean;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          notes?: string | null;
          profile_id?: string | null;
          session_date?: string;
          start_time?: string | null;
          team?: string | null;
          title?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "goalie_sessions_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "goalie_sessions_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      goals: {
        Row: {
          active: boolean;
          created_at: string;
          days: string[] | null;
          family_id: string;
          group_id: string | null;
          icon: string;
          id: string;
          kind: string;
          legacy_id: number | null;
          outdoor: boolean;
          pay: number | null;
          profile_id: string;
          sort_order: number;
          target_minutes: number | null;
          time_label: string | null;
          time_of_day: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          days?: string[] | null;
          family_id?: string;
          group_id?: string | null;
          icon?: string;
          id?: string;
          kind?: string;
          legacy_id?: number | null;
          outdoor?: boolean;
          pay?: number | null;
          profile_id: string;
          sort_order?: number;
          target_minutes?: number | null;
          time_label?: string | null;
          time_of_day?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          days?: string[] | null;
          family_id?: string;
          group_id?: string | null;
          icon?: string;
          id?: string;
          kind?: string;
          legacy_id?: number | null;
          outdoor?: boolean;
          pay?: number | null;
          profile_id?: string;
          sort_order?: number;
          target_minutes?: number | null;
          time_label?: string | null;
          time_of_day?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goals_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "goals_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      grocery_items: {
        Row: {
          checked: boolean;
          created_at: string;
          family_id: string;
          id: string;
          legacy_id: number | null;
          name: string;
          pantry_item_id: string | null;
          pantry_was: string | null;
          quantity: string | null;
          recipe_id: string | null;
          source: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          checked?: boolean;
          created_at?: string;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          name: string;
          pantry_item_id?: string | null;
          pantry_was?: string | null;
          quantity?: string | null;
          recipe_id?: string | null;
          source?: string;
          updated_at?: string;
        };
        Update: {
          checked?: boolean;
          created_at?: string;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          name?: string;
          pantry_item_id?: string | null;
          pantry_was?: string | null;
          quantity?: string | null;
          recipe_id?: string | null;
          source?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "grocery_items_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "grocery_items_pantry_item_id_family_id_fkey";
            columns: ["pantry_item_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "pantry_items";
            referencedColumns: ["id", "family_id"];
          },
          {
            foreignKeyName: "grocery_items_recipe_id_family_id_fkey";
            columns: ["recipe_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      grocery_meal_checks: {
        Row: {
          cleared: boolean;
          covered_dates: string[];
          created_at: string;
          family_id: string;
          imported: boolean;
          item_key: string;
          pantry_item_id: string | null;
          pantry_was: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          cleared?: boolean;
          covered_dates: string[];
          created_at?: string;
          family_id?: string;
          imported?: boolean;
          item_key: string;
          pantry_item_id?: string | null;
          pantry_was?: string | null;
          status: string;
          updated_at?: string;
        };
        Update: {
          cleared?: boolean;
          covered_dates?: string[];
          created_at?: string;
          family_id?: string;
          imported?: boolean;
          item_key?: string;
          pantry_item_id?: string | null;
          pantry_was?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "grocery_meal_checks_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "grocery_meal_checks_pantry_item_id_family_id_fkey";
            columns: ["pantry_item_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "pantry_items";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      maintenance_jobs: {
        Row: {
          active: boolean;
          assigned_to: string | null;
          category: string | null;
          created_at: string;
          family_id: string;
          frequency_days: number | null;
          icon: string;
          id: string;
          last_done: string | null;
          legacy_id: number | null;
          name: string;
          next_due: string | null;
          notes: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          assigned_to?: string | null;
          category?: string | null;
          created_at?: string;
          family_id?: string;
          frequency_days?: number | null;
          icon?: string;
          id?: string;
          last_done?: string | null;
          legacy_id?: number | null;
          name: string;
          next_due?: string | null;
          notes?: string | null;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          assigned_to?: string | null;
          category?: string | null;
          created_at?: string;
          family_id?: string;
          frequency_days?: number | null;
          icon?: string;
          id?: string;
          last_done?: string | null;
          legacy_id?: number | null;
          name?: string;
          next_due?: string | null;
          notes?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "maintenance_jobs_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "maintenance_jobs_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      meal_logs: {
        Row: {
          addons: Json | null;
          created_at: string;
          custom_icon: string | null;
          custom_label: string | null;
          family_id: string;
          has_protein: boolean;
          has_veggie: boolean;
          homemade: boolean;
          id: string;
          is_new_invention: boolean;
          legacy_id: number | null;
          log_date: string;
          meal_slot: string;
          nutrients: Json | null;
          profile_id: string;
          recipe_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          addons?: Json | null;
          created_at?: string;
          custom_icon?: string | null;
          custom_label?: string | null;
          family_id?: string;
          has_protein?: boolean;
          has_veggie?: boolean;
          homemade?: boolean;
          id?: string;
          is_new_invention?: boolean;
          legacy_id?: number | null;
          log_date?: string;
          meal_slot: string;
          nutrients?: Json | null;
          profile_id?: string;
          recipe_id?: string | null;
        };
        Update: {
          addons?: Json | null;
          created_at?: string;
          custom_icon?: string | null;
          custom_label?: string | null;
          family_id?: string;
          has_protein?: boolean;
          has_veggie?: boolean;
          homemade?: boolean;
          id?: string;
          is_new_invention?: boolean;
          legacy_id?: number | null;
          log_date?: string;
          meal_slot?: string;
          nutrients?: Json | null;
          profile_id?: string;
          recipe_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "meal_logs_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meal_logs_profile_id_family_id_fkey";
            columns: ["profile_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id", "family_id"];
          },
          {
            foreignKeyName: "meal_logs_recipe_id_family_id_fkey";
            columns: ["recipe_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      meal_plan: {
        Row: {
          created_at: string;
          family_id: string;
          id: string;
          legacy_id: number | null;
          meal_slot: string;
          note: string | null;
          plan_date: string;
          recipe_id: string | null;
          special: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          meal_slot: string;
          note?: string | null;
          plan_date: string;
          recipe_id?: string | null;
          special?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          meal_slot?: string;
          note?: string | null;
          plan_date?: string;
          recipe_id?: string | null;
          special?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meal_plan_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meal_plan_recipe_id_family_id_fkey";
            columns: ["recipe_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      nutrition_goals: {
        Row: {
          calcium_mg: number | null;
          calorie_goal: number | null;
          calorie_mode: string;
          family_id: string;
          fibre_g: number | null;
          iron_mg: number | null;
          preset: string;
          profile_id: string;
          protein_g: number | null;
          sodium_mg_limit: number | null;
          sugar_g_limit: number | null;
          updated_at: string;
          veg_servings: number | null;
          vit_a_mcg: number | null;
          vit_c_mg: number | null;
          vit_d_mcg: number | null;
        };
        ComputedFields: never;
        Insert: {
          calcium_mg?: number | null;
          calorie_goal?: number | null;
          calorie_mode?: string;
          family_id?: string;
          fibre_g?: number | null;
          iron_mg?: number | null;
          preset?: string;
          profile_id: string;
          protein_g?: number | null;
          sodium_mg_limit?: number | null;
          sugar_g_limit?: number | null;
          updated_at?: string;
          veg_servings?: number | null;
          vit_a_mcg?: number | null;
          vit_c_mg?: number | null;
          vit_d_mcg?: number | null;
        };
        Update: {
          calcium_mg?: number | null;
          calorie_goal?: number | null;
          calorie_mode?: string;
          family_id?: string;
          fibre_g?: number | null;
          iron_mg?: number | null;
          preset?: string;
          profile_id?: string;
          protein_g?: number | null;
          sodium_mg_limit?: number | null;
          sugar_g_limit?: number | null;
          updated_at?: string;
          veg_servings?: number | null;
          vit_a_mcg?: number | null;
          vit_c_mg?: number | null;
          vit_d_mcg?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "nutrition_goals_profile_id_family_id_fkey";
            columns: ["profile_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      pantry_items: {
        Row: {
          archived: boolean;
          created_at: string;
          family_id: string;
          id: string;
          legacy_id: number | null;
          location_id: string;
          name: string;
          notes: string | null;
          perishable: boolean;
          photo_path: string | null;
          price_name: string | null;
          quantity: string | null;
          staple: boolean;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived?: boolean;
          created_at?: string;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          location_id: string;
          name: string;
          notes?: string | null;
          perishable?: boolean;
          photo_path?: string | null;
          price_name?: string | null;
          quantity?: string | null;
          staple?: boolean;
          status?: string;
          updated_at?: string;
        };
        Update: {
          archived?: boolean;
          created_at?: string;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          location_id?: string;
          name?: string;
          notes?: string | null;
          perishable?: boolean;
          photo_path?: string | null;
          price_name?: string | null;
          quantity?: string | null;
          staple?: boolean;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pantry_items_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pantry_items_location_id_family_id_fkey";
            columns: ["location_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "pantry_locations";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      pantry_locations: {
        Row: {
          created_at: string;
          family_id: string;
          icon: string;
          id: string;
          label: string;
          legacy_key: string | null;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          family_id?: string;
          icon?: string;
          id?: string;
          label: string;
          legacy_key?: string | null;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          family_id?: string;
          icon?: string;
          id?: string;
          label?: string;
          legacy_key?: string | null;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pantry_locations_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      price_entries: {
        Row: {
          category_key: string | null;
          created_at: string;
          family_id: string;
          id: string;
          item_name: string;
          legacy_id: number | null;
          noted_on: string;
          on_sale: boolean;
          price: number;
          price_only: boolean;
          receipt_name: string | null;
          size: string | null;
          store: string;
          unit: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          category_key?: string | null;
          created_at?: string;
          family_id?: string;
          id?: string;
          item_name: string;
          legacy_id?: number | null;
          noted_on?: string;
          on_sale?: boolean;
          price: number;
          price_only?: boolean;
          receipt_name?: string | null;
          size?: string | null;
          store: string;
          unit?: string | null;
          updated_at?: string;
        };
        Update: {
          category_key?: string | null;
          created_at?: string;
          family_id?: string;
          id?: string;
          item_name?: string;
          legacy_id?: number | null;
          noted_on?: string;
          on_sale?: boolean;
          price?: number;
          price_only?: boolean;
          receipt_name?: string | null;
          size?: string | null;
          store?: string;
          unit?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "price_entries_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      price_links: {
        Row: {
          created_at: string;
          family_id: string;
          id: string;
          name: string;
          price_name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          family_id?: string;
          id?: string;
          name: string;
          price_name: string;
        };
        Update: {
          created_at?: string;
          family_id?: string;
          id?: string;
          name?: string;
          price_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "price_links_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      price_name_aliases: {
        Row: {
          created_at: string;
          family_id: string;
          id: string;
          nickname: string;
          receipt_name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          family_id?: string;
          id?: string;
          nickname: string;
          receipt_name: string;
        };
        Update: {
          created_at?: string;
          family_id?: string;
          id?: string;
          nickname?: string;
          receipt_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "price_name_aliases_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      price_pack_sizes: {
        Row: {
          count: number | null;
          created_at: string;
          family_id: string;
          grams: number | null;
          id: string;
          note: string | null;
          price_name: string;
        };
        ComputedFields: never;
        Insert: {
          count?: number | null;
          created_at?: string;
          family_id?: string;
          grams?: number | null;
          id?: string;
          note?: string | null;
          price_name: string;
        };
        Update: {
          count?: number | null;
          created_at?: string;
          family_id?: string;
          grams?: number | null;
          id?: string;
          note?: string | null;
          price_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "price_pack_sizes_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      price_watch_items: {
        Row: {
          created_at: string;
          family_id: string;
          id: string;
          item_name: string;
          legacy_id: number | null;
          notes: string | null;
          updated_at: string;
          usual_quantity: number | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          family_id?: string;
          id?: string;
          item_name: string;
          legacy_id?: number | null;
          notes?: string | null;
          updated_at?: string;
          usual_quantity?: number | null;
        };
        Update: {
          created_at?: string;
          family_id?: string;
          id?: string;
          item_name?: string;
          legacy_id?: number | null;
          notes?: string | null;
          updated_at?: string;
          usual_quantity?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "price_watch_items_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      price_watch_links: {
        Row: {
          created_at: string;
          family_id: string;
          id: string;
          label: string | null;
          sort_order: number;
          url: string;
          watch_item_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          family_id?: string;
          id?: string;
          label?: string | null;
          sort_order?: number;
          url: string;
          watch_item_id: string;
        };
        Update: {
          created_at?: string;
          family_id?: string;
          id?: string;
          label?: string | null;
          sort_order?: number;
          url?: string;
          watch_item_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "price_watch_links_watch_item_id_family_id_fkey";
            columns: ["watch_item_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "price_watch_items";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          color_theme: string;
          created_at: string;
          display_name: string;
          family_id: string;
          id: string;
          role: Database["public"]["Enums"]["family_role"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          color_theme?: string;
          created_at?: string;
          display_name: string;
          family_id: string;
          id: string;
          role: Database["public"]["Enums"]["family_role"];
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          color_theme?: string;
          created_at?: string;
          display_name?: string;
          family_id?: string;
          id?: string;
          role?: Database["public"]["Enums"]["family_role"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      recipe_addons: {
        Row: {
          added_sugar_g: number | null;
          calcium_mg: number | null;
          calories_per_serving: number | null;
          carbs_g: number | null;
          choice_group: string | null;
          components: Json | null;
          family_id: string;
          fat_g: number | null;
          fibre_g: number | null;
          id: string;
          iron_mg: number | null;
          name: string;
          protein_g: number | null;
          recipe_id: string;
          sodium_mg: number | null;
          sort_order: number;
          sugar_g: number | null;
          veg_servings: number | null;
          vit_a_mcg: number | null;
          vit_c_mg: number | null;
          vit_d_mcg: number | null;
        };
        ComputedFields: never;
        Insert: {
          added_sugar_g?: number | null;
          calcium_mg?: number | null;
          calories_per_serving?: number | null;
          carbs_g?: number | null;
          choice_group?: string | null;
          components?: Json | null;
          family_id?: string;
          fat_g?: number | null;
          fibre_g?: number | null;
          id?: string;
          iron_mg?: number | null;
          name: string;
          protein_g?: number | null;
          recipe_id: string;
          sodium_mg?: number | null;
          sort_order?: number;
          sugar_g?: number | null;
          veg_servings?: number | null;
          vit_a_mcg?: number | null;
          vit_c_mg?: number | null;
          vit_d_mcg?: number | null;
        };
        Update: {
          added_sugar_g?: number | null;
          calcium_mg?: number | null;
          calories_per_serving?: number | null;
          carbs_g?: number | null;
          choice_group?: string | null;
          components?: Json | null;
          family_id?: string;
          fat_g?: number | null;
          fibre_g?: number | null;
          id?: string;
          iron_mg?: number | null;
          name?: string;
          protein_g?: number | null;
          recipe_id?: string;
          sodium_mg?: number | null;
          sort_order?: number;
          sugar_g?: number | null;
          veg_servings?: number | null;
          vit_a_mcg?: number | null;
          vit_c_mg?: number | null;
          vit_d_mcg?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "recipe_addons_recipe_id_family_id_fkey";
            columns: ["recipe_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      recipe_favorites: {
        Row: {
          created_at: string;
          family_id: string;
          profile_id: string;
          recipe_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          family_id?: string;
          profile_id: string;
          recipe_id: string;
        };
        Update: {
          created_at?: string;
          family_id?: string;
          profile_id?: string;
          recipe_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recipe_favorites_profile_id_family_id_fkey";
            columns: ["profile_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id", "family_id"];
          },
          {
            foreignKeyName: "recipe_favorites_recipe_id_family_id_fkey";
            columns: ["recipe_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      recipe_ingredients: {
        Row: {
          amount: number | null;
          family_id: string;
          food_id: string | null;
          id: string;
          name: string;
          quantity: string | null;
          recipe_id: string;
          section: string | null;
          skip_nutrition: boolean;
          sort_order: number;
          unit: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount?: number | null;
          family_id?: string;
          food_id?: string | null;
          id?: string;
          name: string;
          quantity?: string | null;
          recipe_id: string;
          section?: string | null;
          skip_nutrition?: boolean;
          sort_order?: number;
          unit?: string | null;
        };
        Update: {
          amount?: number | null;
          family_id?: string;
          food_id?: string | null;
          id?: string;
          name?: string;
          quantity?: string | null;
          recipe_id?: string;
          section?: string | null;
          skip_nutrition?: boolean;
          sort_order?: number;
          unit?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "recipe_ingredients_food_id_family_id_fkey";
            columns: ["food_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "foods";
            referencedColumns: ["id", "family_id"];
          },
          {
            foreignKeyName: "recipe_ingredients_recipe_id_family_id_fkey";
            columns: ["recipe_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      recipe_substitutions: {
        Row: {
          family_id: string;
          id: string;
          note: string | null;
          profile_id: string;
          recipe_id: string;
          substitute_recipe_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          family_id?: string;
          id?: string;
          note?: string | null;
          profile_id: string;
          recipe_id: string;
          substitute_recipe_id?: string | null;
        };
        Update: {
          family_id?: string;
          id?: string;
          note?: string | null;
          profile_id?: string;
          recipe_id?: string;
          substitute_recipe_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "recipe_substitutions_profile_id_family_id_fkey";
            columns: ["profile_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id", "family_id"];
          },
          {
            foreignKeyName: "recipe_substitutions_recipe_id_family_id_fkey";
            columns: ["recipe_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id", "family_id"];
          },
          {
            foreignKeyName: "recipe_substitutions_substitute_recipe_id_family_id_fkey";
            columns: ["substitute_recipe_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      recipes: {
        Row: {
          added_sugar_g: number | null;
          archived_at: string | null;
          calcium_mg: number | null;
          calories_per_serving: number | null;
          carbs_g: number | null;
          created_at: string;
          created_by: string | null;
          edited_at: string | null;
          family_id: string;
          family_rating: number | null;
          fat_g: number | null;
          fibre_g: number | null;
          has_protein: boolean;
          has_veggie: boolean;
          homemade: boolean;
          icon: string;
          id: string;
          image_path: string | null;
          instructions: string;
          iron_mg: number | null;
          legacy_id: number | null;
          meal_types: string[];
          name: string;
          prep_time_minutes: number | null;
          price_per_serving: number | null;
          protein_g: number | null;
          protein_type: string | null;
          servings: number;
          sodium_mg: number | null;
          source_url: string | null;
          sugar_g: number | null;
          tags: string[];
          updated_at: string;
          veg_servings: number | null;
          vit_a_mcg: number | null;
          vit_c_mg: number | null;
          vit_d_mcg: number | null;
        };
        ComputedFields: never;
        Insert: {
          added_sugar_g?: number | null;
          archived_at?: string | null;
          calcium_mg?: number | null;
          calories_per_serving?: number | null;
          carbs_g?: number | null;
          created_at?: string;
          created_by?: string | null;
          edited_at?: string | null;
          family_id?: string;
          family_rating?: number | null;
          fat_g?: number | null;
          fibre_g?: number | null;
          has_protein?: boolean;
          has_veggie?: boolean;
          homemade?: boolean;
          icon?: string;
          id?: string;
          image_path?: string | null;
          instructions?: string;
          iron_mg?: number | null;
          legacy_id?: number | null;
          meal_types?: string[];
          name: string;
          prep_time_minutes?: number | null;
          price_per_serving?: number | null;
          protein_g?: number | null;
          protein_type?: string | null;
          servings?: number;
          sodium_mg?: number | null;
          source_url?: string | null;
          sugar_g?: number | null;
          tags?: string[];
          updated_at?: string;
          veg_servings?: number | null;
          vit_a_mcg?: number | null;
          vit_c_mg?: number | null;
          vit_d_mcg?: number | null;
        };
        Update: {
          added_sugar_g?: number | null;
          archived_at?: string | null;
          calcium_mg?: number | null;
          calories_per_serving?: number | null;
          carbs_g?: number | null;
          created_at?: string;
          created_by?: string | null;
          edited_at?: string | null;
          family_id?: string;
          family_rating?: number | null;
          fat_g?: number | null;
          fibre_g?: number | null;
          has_protein?: boolean;
          has_veggie?: boolean;
          homemade?: boolean;
          icon?: string;
          id?: string;
          image_path?: string | null;
          instructions?: string;
          iron_mg?: number | null;
          legacy_id?: number | null;
          meal_types?: string[];
          name?: string;
          prep_time_minutes?: number | null;
          price_per_serving?: number | null;
          protein_g?: number | null;
          protein_type?: string | null;
          servings?: number;
          sodium_mg?: number | null;
          source_url?: string | null;
          sugar_g?: number | null;
          tags?: string[];
          updated_at?: string;
          veg_servings?: number | null;
          vit_a_mcg?: number | null;
          vit_c_mg?: number | null;
          vit_d_mcg?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "recipes_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recipes_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      renovation_dependencies: {
        Row: {
          depends_on_id: string;
          family_id: string;
          project_id: string;
        };
        ComputedFields: never;
        Insert: {
          depends_on_id: string;
          family_id?: string;
          project_id: string;
        };
        Update: {
          depends_on_id?: string;
          family_id?: string;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "renovation_dependencies_family_id_depends_on_id_fkey";
            columns: ["family_id", "depends_on_id"];
            isOneToOne: false;
            referencedRelation: "renovation_projects";
            referencedColumns: ["family_id", "id"];
          },
          {
            foreignKeyName: "renovation_dependencies_family_id_project_id_fkey";
            columns: ["family_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "renovation_projects";
            referencedColumns: ["family_id", "id"];
          },
        ];
      };
      renovation_expenses: {
        Row: {
          amount: number;
          created_at: string;
          family_id: string;
          id: string;
          legacy_id: number | null;
          note: string | null;
          project_id: string;
          spent_on: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          note?: string | null;
          project_id: string;
          spent_on?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          note?: string | null;
          project_id?: string;
          spent_on?: string;
        };
        Relationships: [
          {
            foreignKeyName: "renovation_expenses_family_id_project_id_fkey";
            columns: ["family_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "renovation_projects";
            referencedColumns: ["family_id", "id"];
          },
        ];
      };
      renovation_issues: {
        Row: {
          body: string;
          created_at: string;
          family_id: string;
          id: string;
          kind: string;
          legacy_id: number | null;
          project_id: string;
          resolved: boolean;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          family_id?: string;
          id?: string;
          kind?: string;
          legacy_id?: number | null;
          project_id: string;
          resolved?: boolean;
        };
        Update: {
          body?: string;
          created_at?: string;
          family_id?: string;
          id?: string;
          kind?: string;
          legacy_id?: number | null;
          project_id?: string;
          resolved?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "renovation_issues_family_id_project_id_fkey";
            columns: ["family_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "renovation_projects";
            referencedColumns: ["family_id", "id"];
          },
        ];
      };
      renovation_projects: {
        Row: {
          active: boolean;
          area: string | null;
          budget: number | null;
          created_at: string;
          description: string | null;
          family_id: string;
          icon: string;
          id: string;
          legacy_id: number | null;
          location: string | null;
          name: string;
          phase: number | null;
          priority: string;
          tags: string[];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          area?: string | null;
          budget?: number | null;
          created_at?: string;
          description?: string | null;
          family_id?: string;
          icon?: string;
          id?: string;
          legacy_id?: number | null;
          location?: string | null;
          name: string;
          phase?: number | null;
          priority?: string;
          tags?: string[];
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          area?: string | null;
          budget?: number | null;
          created_at?: string;
          description?: string | null;
          family_id?: string;
          icon?: string;
          id?: string;
          legacy_id?: number | null;
          location?: string | null;
          name?: string;
          phase?: number | null;
          priority?: string;
          tags?: string[];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "renovation_projects_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      renovation_steps: {
        Row: {
          cost_high: number | null;
          cost_low: number | null;
          cost_note: string | null;
          created_at: string;
          diy_hire: string | null;
          done: boolean;
          family_id: string;
          id: string;
          legacy_id: number | null;
          name: string;
          notes: string | null;
          phase: number | null;
          priority: string;
          project_id: string;
          sort_order: number;
          stage: string;
          suggested: boolean;
          system: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          cost_high?: number | null;
          cost_low?: number | null;
          cost_note?: string | null;
          created_at?: string;
          diy_hire?: string | null;
          done?: boolean;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          name: string;
          notes?: string | null;
          phase?: number | null;
          priority?: string;
          project_id: string;
          sort_order?: number;
          stage?: string;
          suggested?: boolean;
          system?: string | null;
          updated_at?: string;
        };
        Update: {
          cost_high?: number | null;
          cost_low?: number | null;
          cost_note?: string | null;
          created_at?: string;
          diy_hire?: string | null;
          done?: boolean;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          name?: string;
          notes?: string | null;
          phase?: number | null;
          priority?: string;
          project_id?: string;
          sort_order?: number;
          stage?: string;
          suggested?: boolean;
          system?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "renovation_steps_family_id_project_id_fkey";
            columns: ["family_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "renovation_projects";
            referencedColumns: ["family_id", "id"];
          },
        ];
      };
      savings_accounts: {
        Row: {
          annual_rate: number;
          created_at: string;
          family_id: string;
          interest_from: string;
          months_posted: number;
          profile_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          annual_rate?: number;
          created_at?: string;
          family_id: string;
          interest_from?: string;
          months_posted?: number;
          profile_id: string;
          updated_at?: string;
        };
        Update: {
          annual_rate?: number;
          created_at?: string;
          family_id?: string;
          interest_from?: string;
          months_posted?: number;
          profile_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "savings_accounts_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "savings_accounts_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      savings_entries: {
        Row: {
          amount: number;
          created_at: string;
          family_id: string;
          id: string;
          legacy_id: number | null;
          profile_id: string;
          reason: string | null;
          source: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          family_id: string;
          id?: string;
          legacy_id?: number | null;
          profile_id: string;
          reason?: string | null;
          source: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          profile_id?: string;
          reason?: string | null;
          source?: string;
        };
        Relationships: [
          {
            foreignKeyName: "savings_entries_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "savings_entries_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      screen_time: {
        Row: {
          best_streak: number;
          created_at: string;
          family_id: string;
          minutes: number;
          profile_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          best_streak?: number;
          created_at?: string;
          family_id?: string;
          minutes?: number;
          profile_id: string;
          updated_at?: string;
        };
        Update: {
          best_streak?: number;
          created_at?: string;
          family_id?: string;
          minutes?: number;
          profile_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "screen_time_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "screen_time_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      screen_time_redemptions: {
        Row: {
          family_id: string;
          id: string;
          legacy_id: number | null;
          minutes: number;
          note: string | null;
          profile_id: string;
          redeemed_at: string;
        };
        ComputedFields: never;
        Insert: {
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          minutes: number;
          note?: string | null;
          profile_id: string;
          redeemed_at?: string;
        };
        Update: {
          family_id?: string;
          id?: string;
          legacy_id?: number | null;
          minutes?: number;
          note?: string | null;
          profile_id?: string;
          redeemed_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "screen_time_redemptions_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "screen_time_redemptions_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      theme_nights: {
        Row: {
          day_of_week: number;
          family_id: string;
          icon: string;
          label: string;
        };
        ComputedFields: never;
        Insert: {
          day_of_week: number;
          family_id?: string;
          icon?: string;
          label: string;
        };
        Update: {
          day_of_week?: number;
          family_id?: string;
          icon?: string;
          label?: string;
        };
        Relationships: [
          {
            foreignKeyName: "theme_nights_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
      workout_exercises: {
        Row: {
          block: string | null;
          detail: string | null;
          exercise_id: string;
          family_id: string;
          id: string;
          sort_order: number;
          target: number | null;
          workout_id: string;
        };
        ComputedFields: never;
        Insert: {
          block?: string | null;
          detail?: string | null;
          exercise_id: string;
          family_id?: string;
          id?: string;
          sort_order?: number;
          target?: number | null;
          workout_id: string;
        };
        Update: {
          block?: string | null;
          detail?: string | null;
          exercise_id?: string;
          family_id?: string;
          id?: string;
          sort_order?: number;
          target?: number | null;
          workout_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workout_exercises_exercise_id_family_id_fkey";
            columns: ["exercise_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id", "family_id"];
          },
          {
            foreignKeyName: "workout_exercises_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workout_exercises_workout_id_family_id_fkey";
            columns: ["workout_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "workouts";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      workout_plan: {
        Row: {
          day: string;
          family_id: string;
          profile_id: string;
          workout_id: string;
        };
        ComputedFields: never;
        Insert: {
          day: string;
          family_id?: string;
          profile_id: string;
          workout_id: string;
        };
        Update: {
          day?: string;
          family_id?: string;
          profile_id?: string;
          workout_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workout_plan_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workout_plan_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workout_plan_workout_id_family_id_fkey";
            columns: ["workout_id", "family_id"];
            isOneToOne: false;
            referencedRelation: "workouts";
            referencedColumns: ["id", "family_id"];
          },
        ];
      };
      workouts: {
        Row: {
          active: boolean;
          created_at: string;
          edited: boolean;
          family_id: string;
          icon: string;
          id: string;
          legacy_id: number | null;
          name: string;
          notes: string | null;
          shared: boolean;
          specialty_label: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          edited?: boolean;
          family_id?: string;
          icon?: string;
          id?: string;
          legacy_id?: number | null;
          name: string;
          notes?: string | null;
          shared?: boolean;
          specialty_label?: string | null;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          edited?: boolean;
          family_id?: string;
          icon?: string;
          id?: string;
          legacy_id?: number | null;
          name?: string;
          notes?: string | null;
          shared?: boolean;
          specialty_label?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workouts_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      add_log_entry: {
        Args: {
          amount: number;
          category: string;
          icon?: string;
          log_date: string;
          name: string;
          note?: string;
          on_card: boolean;
        };
        Returns: string;
      };
      adjust_allowance: {
        Args: { amount: number; person: string; reason?: string };
        Returns: undefined;
      };
      apply_savings_interest: { Args: { person: string }; Returns: undefined };
      approve_pending: {
        Args: { icons: Json; item?: string };
        Returns: number;
      };
      buy_decision: {
        Args: { cost: number; decision: string; on_card: boolean };
        Returns: undefined;
      };
      claim_job: { Args: { job: string; person: string }; Returns: undefined };
      delete_log_entry: { Args: { entry: string }; Returns: undefined };
      deposit_savings: {
        Args: { amount: number; note?: string; person: string };
        Returns: undefined;
      };
      finish_job: { Args: { job: string }; Returns: undefined };
      import_statement: {
        Args: {
          card_moves: Json;
          entries: Json;
          pocket_moves: Json;
          review: Json;
          source: string;
        };
        Returns: Json;
      };
      log_exercise: {
        Args: {
          amount: number;
          exercise: string;
          id: string;
          log_date: string;
          person: string;
          workout?: string;
        };
        Returns: number;
      };
      pay_out_allowance: { Args: { person: string }; Returns: number };
      redeem_screen_time: {
        Args: { amount: number; note?: string; person: string };
        Returns: undefined;
      };
      review_job: {
        Args: { decision: string; job: string; note?: string };
        Returns: undefined;
      };
      save_recipe: {
        Args: {
          p_addons: Json;
          p_id?: string;
          p_ingredients: Json;
          p_recipe: Json;
        };
        Returns: string;
      };
      set_bill_paid: {
        Args: { bill: string; paid: boolean };
        Returns: undefined;
      };
      set_finance_amount: {
        Args: {
          effective?: string;
          kind: string;
          new_amount: number;
          note?: string;
          target: string;
        };
        Returns: undefined;
      };
      set_fund_item_paid: {
        Args: { item: string; paid: boolean };
        Returns: undefined;
      };
      set_goal: {
        Args: { day: string; done: boolean; goal: string; minutes?: number };
        Returns: undefined;
      };
      set_savings_balance: {
        Args: { balance: number; note?: string; person: string };
        Returns: undefined;
      };
      set_savings_rate: {
        Args: { person: string; rate: number };
        Returns: undefined;
      };
      set_workout_plan: {
        Args: { slots: Json; workout: string };
        Returns: undefined;
      };
      settle_log_entries: { Args: { entry?: string }; Returns: number };
      transfer_money: {
        Args: {
          amount: number;
          note?: string;
          person: string;
          to_savings: boolean;
        };
        Returns: undefined;
      };
      undo_exercise_log: { Args: { id: string }; Returns: undefined };
      update_fund_item: {
        Args: {
          amount: number;
          due_date?: string;
          item: string;
          name: string;
          when_label?: string;
        };
        Returns: undefined;
      };
      update_log_entry: {
        Args: {
          amount: number;
          category: string;
          entry: string;
          log_date: string;
          name: string;
          note?: string;
        };
        Returns: undefined;
      };
    };
    Enums: {
      family_role: "parent" | "kid";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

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
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      family_role: ["parent", "kid"],
    },
  },
} as const;
