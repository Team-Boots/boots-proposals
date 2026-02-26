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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      agent_runs: {
        Row: {
          created_at: string | null
          current_step: string | null
          id: string
          internal_log: Json | null
          needs_human_review: boolean | null
          org_id: string
          proposal_id: string | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          current_step?: string | null
          id?: string
          internal_log?: Json | null
          needs_human_review?: boolean | null
          org_id: string
          proposal_id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          current_step?: string | null
          id?: string
          internal_log?: Json | null
          needs_human_review?: boolean | null
          org_id?: string
          proposal_id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_runs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_runs_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          created_at: string
          id: string
          ip_address: string | null
          metadata: Json | null
          org_id: string
          resource_id: string | null
          resource_type: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          org_id: string
          resource_id?: string | null
          resource_type?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          org_id?: string
          resource_id?: string | null
          resource_type?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      client_intelligence: {
        Row: {
          client_id: string | null
          client_name: string
          deal_history: Json | null
          embedding: string | null
          id: string
          org_id: string
          psychographics: Json | null
          updated_at: string | null
        }
        Insert: {
          client_id?: string | null
          client_name: string
          deal_history?: Json | null
          embedding?: string | null
          id?: string
          org_id: string
          psychographics?: Json | null
          updated_at?: string | null
        }
        Update: {
          client_id?: string | null
          client_name?: string
          deal_history?: Json | null
          embedding?: string | null
          id?: string
          org_id?: string
          psychographics?: Json | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_intelligence_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_intelligence_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          created_at: string | null
          email: string | null
          id: string
          location: string | null
          name: string
          notes: string | null
          org_id: string
          phone: string | null
          service_category: string | null
          status: string | null
          updated_at: string | null
          website_url: string | null
        }
        Insert: {
          created_at?: string | null
          email?: string | null
          id?: string
          location?: string | null
          name: string
          notes?: string | null
          org_id: string
          phone?: string | null
          service_category?: string | null
          status?: string | null
          updated_at?: string | null
          website_url?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          id?: string
          location?: string | null
          name?: string
          notes?: string | null
          org_id?: string
          phone?: string | null
          service_category?: string | null
          status?: string | null
          updated_at?: string | null
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      contracts: {
        Row: {
          client_id: string | null
          client_name: string
          confidentiality_years: number
          created_at: string
          effective_date: string | null
          governing_state: string
          id: string
          ip_details: string
          ip_option: string
          late_fee_terms: string
          maintenance_rate: string
          maintenance_tier: string
          notes: string
          org_id: string
          payment_deposit: string
          payment_final: string
          payment_methods: string
          payment_prototype: string
          project_name: string
          proposal_id: string | null
          prototype_review_days: number
          provider_name: string
          revision_rate: string
          revision_rounds: number
          scope_deliverables: Json
          scope_description: string
          signed_date: string | null
          slug: string | null
          status: string
          termination_notice_days: number
          timeline_days: string
          title: string
          total_value: string
          updated_at: string
        }
        Insert: {
          client_id?: string | null
          client_name?: string
          confidentiality_years?: number
          created_at?: string
          effective_date?: string | null
          governing_state?: string
          id?: string
          ip_details?: string
          ip_option?: string
          late_fee_terms?: string
          maintenance_rate?: string
          maintenance_tier?: string
          notes?: string
          org_id: string
          payment_deposit?: string
          payment_final?: string
          payment_methods?: string
          payment_prototype?: string
          project_name?: string
          proposal_id?: string | null
          prototype_review_days?: number
          provider_name?: string
          revision_rate?: string
          revision_rounds?: number
          scope_deliverables?: Json
          scope_description?: string
          signed_date?: string | null
          slug?: string | null
          status?: string
          termination_notice_days?: number
          timeline_days?: string
          title?: string
          total_value?: string
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          client_name?: string
          confidentiality_years?: number
          created_at?: string
          effective_date?: string | null
          governing_state?: string
          id?: string
          ip_details?: string
          ip_option?: string
          late_fee_terms?: string
          maintenance_rate?: string
          maintenance_tier?: string
          notes?: string
          org_id?: string
          payment_deposit?: string
          payment_final?: string
          payment_methods?: string
          payment_prototype?: string
          project_name?: string
          proposal_id?: string | null
          prototype_review_days?: number
          provider_name?: string
          revision_rate?: string
          revision_rounds?: number
          scope_deliverables?: Json
          scope_description?: string
          signed_date?: string | null
          slug?: string | null
          status?: string
          termination_notice_days?: number
          timeline_days?: string
          title?: string
          total_value?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      invite_codes: {
        Row: {
          code: string
          created_at: string | null
          expires_at: string | null
          id: string
          notes: string | null
          used_at: string | null
          used_by: string | null
          used_by_email: string | null
        }
        Insert: {
          code: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          notes?: string | null
          used_at?: string | null
          used_by?: string | null
          used_by_email?: string | null
        }
        Update: {
          code?: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          notes?: string | null
          used_at?: string | null
          used_by?: string | null
          used_by_email?: string | null
        }
        Relationships: []
      }
      invoices: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          id: string
          invoice_url: string | null
          org_id: string
          period_end: string | null
          period_start: string | null
          status: string
          stripe_invoice_id: string | null
        }
        Insert: {
          amount_cents: number
          created_at?: string
          currency?: string
          id?: string
          invoice_url?: string | null
          org_id: string
          period_end?: string | null
          period_start?: string | null
          status?: string
          stripe_invoice_id?: string | null
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          id?: string
          invoice_url?: string | null
          org_id?: string
          period_end?: string | null
          period_start?: string | null
          status?: string
          stripe_invoice_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          actual_cost_cents: number | null
          actual_tokens: number | null
          claimed_at: string | null
          completed_at: string | null
          created_at: string
          created_by: string
          error: string | null
          error_code: string | null
          estimated_cost_cents: number | null
          estimated_tokens: number | null
          id: string
          job_type: string
          max_retries: number | null
          org_id: string
          payload: Json
          result: Json | null
          retry_count: number | null
          status: string
          updated_at: string
        }
        Insert: {
          actual_cost_cents?: number | null
          actual_tokens?: number | null
          claimed_at?: string | null
          completed_at?: string | null
          created_at?: string
          created_by: string
          error?: string | null
          error_code?: string | null
          estimated_cost_cents?: number | null
          estimated_tokens?: number | null
          id?: string
          job_type: string
          max_retries?: number | null
          org_id: string
          payload: Json
          result?: Json | null
          retry_count?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          actual_cost_cents?: number | null
          actual_tokens?: number | null
          claimed_at?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string
          error?: string | null
          error_code?: string | null
          estimated_cost_cents?: number | null
          estimated_tokens?: number | null
          id?: string
          job_type?: string
          max_retries?: number | null
          org_id?: string
          payload?: Json
          result?: Json | null
          retry_count?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_brain: {
        Row: {
          content_text: string
          content_type: string
          created_at: string | null
          embedding: string | null
          id: string
          metadata: Json | null
          org_id: string
        }
        Insert: {
          content_text: string
          content_type: string
          created_at?: string | null
          embedding?: string | null
          id?: string
          metadata?: Json | null
          org_id: string
        }
        Update: {
          content_text?: string
          content_type?: string
          created_at?: string | null
          embedding?: string | null
          id?: string
          metadata?: Json | null
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_brain_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_members: {
        Row: {
          accepted_at: string | null
          created_at: string
          id: string
          invited_at: string
          invited_by: string | null
          org_id: string
          profile_id: string
          role: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          invited_at?: string
          invited_by?: string | null
          org_id: string
          profile_id: string
          role?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          invited_at?: string
          invited_by?: string | null
          org_id?: string
          profile_id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_members_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_members_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          ai_enabled: boolean
          branding: Json
          chatbot_instructions: string | null
          completed_onboarding: boolean
          created_at: string
          custom_domain: string | null
          id: string
          is_test: boolean
          max_contracts: number
          max_members: number
          max_proposals: number
          name: string
          plan: string
          slug: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
        }
        Insert: {
          ai_enabled?: boolean
          branding?: Json
          chatbot_instructions?: string | null
          completed_onboarding?: boolean
          created_at?: string
          custom_domain?: string | null
          id?: string
          is_test?: boolean
          max_contracts?: number
          max_members?: number
          max_proposals?: number
          name: string
          plan?: string
          slug: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          ai_enabled?: boolean
          branding?: Json
          chatbot_instructions?: string | null
          completed_onboarding?: boolean
          created_at?: string
          custom_domain?: string | null
          id?: string
          is_test?: boolean
          max_contracts?: number
          max_members?: number
          max_proposals?: number
          name?: string
          plan?: string
          slug?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      page_views: {
        Row: {
          country: string | null
          device_type: string | null
          document_id: string
          document_type: string
          duration_seconds: number | null
          id: string
          org_id: string
          referrer: string | null
          sections_viewed: Json | null
          slug: string
          user_agent: string | null
          viewed_at: string | null
          viewer_ip: string | null
        }
        Insert: {
          country?: string | null
          device_type?: string | null
          document_id: string
          document_type: string
          duration_seconds?: number | null
          id?: string
          org_id: string
          referrer?: string | null
          sections_viewed?: Json | null
          slug: string
          user_agent?: string | null
          viewed_at?: string | null
          viewer_ip?: string | null
        }
        Update: {
          country?: string | null
          device_type?: string | null
          document_id?: string
          document_type?: string
          duration_seconds?: number | null
          id?: string
          org_id?: string
          referrer?: string | null
          sections_viewed?: Json | null
          slug?: string
          user_agent?: string | null
          viewed_at?: string | null
          viewer_ip?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "page_views_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active_org_id: string | null
          avatar_url: string | null
          created_at: string
          full_name: string
          id: string
          updated_at: string
        }
        Insert: {
          active_org_id?: string | null
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id: string
          updated_at?: string
        }
        Update: {
          active_org_id?: string | null
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_active_org_id_fkey"
            columns: ["active_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      proposal_versions: {
        Row: {
          created_at: string | null
          data: Json
          id: string
          org_id: string
          proposal_id: string
          save_type: string
          saved_by: string | null
          version_number: number
        }
        Insert: {
          created_at?: string | null
          data: Json
          id?: string
          org_id: string
          proposal_id: string
          save_type: string
          saved_by?: string | null
          version_number: number
        }
        Update: {
          created_at?: string | null
          data?: Json
          id?: string
          org_id?: string
          proposal_id?: string
          save_type?: string
          saved_by?: string | null
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "proposal_versions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposal_versions_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      proposals: {
        Row: {
          about_section: Json
          architecture: Json
          auto_saved_at: string | null
          brain_status: string | null
          client_id: string | null
          client_name: string
          comparison: Json | null
          cover_footer_text: string
          created_at: string | null
          date: string
          deal_outcome: string | null
          document_url: string | null
          executive_summary: Json
          features: Json
          generated_by_brain: boolean | null
          id: string
          images: Json | null
          needs_human_review: boolean | null
          next_steps: Json
          org_id: string
          prepared_for: string
          pricing: Json
          problem_section: Json
          project_name: string
          requirements_context: string | null
          slug: string | null
          status: string
          subtitle: string
          tech_stack: Json
          timeline: Json
          updated_at: string | null
          version: string
          website_url: string | null
        }
        Insert: {
          about_section?: Json
          architecture?: Json
          auto_saved_at?: string | null
          brain_status?: string | null
          client_id?: string | null
          client_name?: string
          comparison?: Json | null
          cover_footer_text?: string
          created_at?: string | null
          date?: string
          deal_outcome?: string | null
          document_url?: string | null
          executive_summary?: Json
          features?: Json
          generated_by_brain?: boolean | null
          id?: string
          images?: Json | null
          needs_human_review?: boolean | null
          next_steps?: Json
          org_id: string
          prepared_for?: string
          pricing?: Json
          problem_section?: Json
          project_name: string
          requirements_context?: string | null
          slug?: string | null
          status?: string
          subtitle?: string
          tech_stack?: Json
          timeline?: Json
          updated_at?: string | null
          version?: string
          website_url?: string | null
        }
        Update: {
          about_section?: Json
          architecture?: Json
          auto_saved_at?: string | null
          brain_status?: string | null
          client_id?: string | null
          client_name?: string
          comparison?: Json | null
          cover_footer_text?: string
          created_at?: string | null
          date?: string
          deal_outcome?: string | null
          document_url?: string | null
          executive_summary?: Json
          features?: Json
          generated_by_brain?: boolean | null
          id?: string
          images?: Json | null
          needs_human_review?: boolean | null
          next_steps?: Json
          org_id?: string
          prepared_for?: string
          pricing?: Json
          problem_section?: Json
          project_name?: string
          requirements_context?: string | null
          slug?: string | null
          status?: string
          subtitle?: string
          tech_stack?: Json
          timeline?: Json
          updated_at?: string | null
          version?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "proposals_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposals_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      prospect_intelligence: {
        Row: {
          cached_at: string | null
          created_at: string | null
          id: string
          org_id: string
          profile: Json
          prospect_name: string
          website_url: string | null
        }
        Insert: {
          cached_at?: string | null
          created_at?: string | null
          id?: string
          org_id: string
          profile?: Json
          prospect_name: string
          website_url?: string | null
        }
        Update: {
          cached_at?: string | null
          created_at?: string | null
          id?: string
          org_id?: string
          profile?: Json
          prospect_name?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prospect_intelligence_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          author_name: string | null
          client_id: string | null
          client_name: string | null
          created_at: string | null
          data_mappings: Json | null
          date: string | null
          example_report_filename: string | null
          example_report_text: string | null
          generation_status: Json | null
          id: string
          notes: string | null
          org_id: string
          protocol_data: Json | null
          sections: Json | null
          slug: string | null
          source_documents: Json | null
          status: string
          subtitle: string | null
          title: string
          updated_at: string | null
          version: string | null
        }
        Insert: {
          author_name?: string | null
          client_id?: string | null
          client_name?: string | null
          created_at?: string | null
          data_mappings?: Json | null
          date?: string | null
          example_report_filename?: string | null
          example_report_text?: string | null
          generation_status?: Json | null
          id?: string
          notes?: string | null
          org_id: string
          protocol_data?: Json | null
          sections?: Json | null
          slug?: string | null
          source_documents?: Json | null
          status?: string
          subtitle?: string | null
          title?: string
          updated_at?: string | null
          version?: string | null
        }
        Update: {
          author_name?: string | null
          client_id?: string | null
          client_name?: string | null
          created_at?: string | null
          data_mappings?: Json | null
          date?: string | null
          example_report_filename?: string | null
          example_report_text?: string | null
          generation_status?: Json | null
          id?: string
          notes?: string | null
          org_id?: string
          protocol_data?: Json | null
          sections?: Json | null
          slug?: string | null
          source_documents?: Json | null
          status?: string
          subtitle?: string | null
          title?: string
          updated_at?: string | null
          version?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reports_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          active: boolean | null
          color: string | null
          created_at: string | null
          description: string | null
          id: string
          name: string
          org_id: string
          sort_order: number | null
          updated_at: string | null
        }
        Insert: {
          active?: boolean | null
          color?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
          org_id: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Update: {
          active?: boolean | null
          color?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
          org_id?: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "services_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_webhook_events: {
        Row: {
          event_type: string
          id: string
          processed_at: string
          stripe_event_id: string
        }
        Insert: {
          event_type: string
          id?: string
          processed_at?: string
          stripe_event_id: string
        }
        Update: {
          event_type?: string
          id?: string
          processed_at?: string
          stripe_event_id?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at: string | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          org_id: string
          plan: string
          status: string
          stripe_subscription_id: string | null
          updated_at: string
        }
        Insert: {
          cancel_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          org_id: string
          plan?: string
          status?: string
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          cancel_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          org_id?: string
          plan?: string
          status?: string
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      system_settings: {
        Row: {
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      templates: {
        Row: {
          created_at: string | null
          data: Json
          description: string | null
          id: string
          industry: string | null
          is_system: boolean | null
          name: string
          org_id: string | null
          project_type: string | null
          sections_config: Json | null
          type: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          data?: Json
          description?: string | null
          id?: string
          industry?: string | null
          is_system?: boolean | null
          name: string
          org_id?: string | null
          project_type?: string | null
          sections_config?: Json | null
          type: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          data?: Json
          description?: string | null
          id?: string
          industry?: string | null
          is_system?: boolean | null
          name?: string
          org_id?: string | null
          project_type?: string | null
          sections_config?: Json | null
          type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "templates_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      waitlist: {
        Row: {
          created_at: string | null
          email: string
          id: string
          source: string | null
        }
        Insert: {
          created_at?: string | null
          email: string
          id?: string
          source?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          id?: string
          source?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      active_org_id: { Args: never; Returns: string }
      claim_next_brain_proposal: {
        Args: never
        Returns: {
          about_section: Json
          architecture: Json
          auto_saved_at: string | null
          brain_status: string | null
          client_id: string | null
          client_name: string
          comparison: Json | null
          cover_footer_text: string
          created_at: string | null
          date: string
          deal_outcome: string | null
          document_url: string | null
          executive_summary: Json
          features: Json
          generated_by_brain: boolean | null
          id: string
          images: Json | null
          needs_human_review: boolean | null
          next_steps: Json
          org_id: string
          prepared_for: string
          pricing: Json
          problem_section: Json
          project_name: string
          requirements_context: string | null
          slug: string | null
          status: string
          subtitle: string
          tech_stack: Json
          timeline: Json
          updated_at: string | null
          version: string
          website_url: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "proposals"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_next_job: { Args: { p_job_types?: string[] }; Returns: string }
      has_role: { Args: { required_role: string }; Returns: boolean }
      update_deal_outcome: {
        Args: { p_org_id: string; p_outcome: string; p_proposal_id: string }
        Returns: undefined
      }
    }
    Enums: {
      event_type:
        | "user_signed_up"
        | "org_created"
        | "client_created"
        | "error_app"
        | "error_db"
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
    Enums: {
      event_type: [
        "user_signed_up",
        "org_created",
        "client_created",
        "error_app",
        "error_db",
      ],
    },
  },
} as const
