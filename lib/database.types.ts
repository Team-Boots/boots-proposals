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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      agent_runs: {
        Row: {
          approved_strategy: Json | null
          cached_writer_output: Json | null
          created_at: string | null
          current_step: string | null
          failed_step: string | null
          id: string
          internal_log: Json | null
          needs_human_review: boolean
          org_id: string
          proposal_id: string | null
          resume_from: string | null
          status: string
          strategy_output: Json | null
          updated_at: string | null
        }
        Insert: {
          approved_strategy?: Json | null
          cached_writer_output?: Json | null
          created_at?: string | null
          current_step?: string | null
          failed_step?: string | null
          id?: string
          internal_log?: Json | null
          needs_human_review?: boolean
          org_id: string
          proposal_id?: string | null
          resume_from?: string | null
          status?: string
          strategy_output?: Json | null
          updated_at?: string | null
        }
        Update: {
          approved_strategy?: Json | null
          cached_writer_output?: Json | null
          created_at?: string | null
          current_step?: string | null
          failed_step?: string | null
          id?: string
          internal_log?: Json | null
          needs_human_review?: boolean
          org_id?: string
          proposal_id?: string | null
          resume_from?: string | null
          status?: string
          strategy_output?: Json | null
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
      agents: {
        Row: {
          config: Json | null
          created_at: string | null
          description: string | null
          domain: string | null
          icon: string | null
          id: string
          infrastructure: string | null
          name: string
          slug: string
          status: string
          type: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          config?: Json | null
          created_at?: string | null
          description?: string | null
          domain?: string | null
          icon?: string | null
          id?: string
          infrastructure?: string | null
          name: string
          slug: string
          status?: string
          type?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          config?: Json | null
          created_at?: string | null
          description?: string | null
          domain?: string | null
          icon?: string | null
          id?: string
          infrastructure?: string | null
          name?: string
          slug?: string
          status?: string
          type?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          actor_scope: string
          created_at: string
          id: string
          ip_address: string | null
          metadata: Json | null
          org_id: string | null
          resource_id: string | null
          resource_type: string | null
          session_id: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          actor_scope?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          org_id?: string | null
          resource_id?: string | null
          resource_type?: string | null
          session_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          actor_scope?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          org_id?: string | null
          resource_id?: string | null
          resource_type?: string | null
          session_id?: string | null
          user_agent?: string | null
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
      cc_assets: {
        Row: {
          category: string
          created_at: string
          file_size: number
          file_type: string
          id: string
          name: string
          notes: string
          storage_path: string
          tags: string
          updated_at: string
          user_id: string
        }
        Insert: {
          category?: string
          created_at?: string
          file_size?: number
          file_type?: string
          id?: string
          name?: string
          notes?: string
          storage_path: string
          tags?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          category?: string
          created_at?: string
          file_size?: number
          file_type?: string
          id?: string
          name?: string
          notes?: string
          storage_path?: string
          tags?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cc_brand_colors: {
        Row: {
          created_at: string | null
          hex: string
          id: string
          name: string
          sort_order: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          hex: string
          id?: string
          name?: string
          sort_order?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          hex?: string
          id?: string
          name?: string
          sort_order?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cc_brand_colors_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
        ]
      }
      cc_campaigns: {
        Row: {
          channel: string
          created_at: string
          end_date: string | null
          id: string
          name: string
          notes: string
          start_date: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          channel?: string
          created_at?: string
          end_date?: string | null
          id?: string
          name?: string
          notes?: string
          start_date?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          channel?: string
          created_at?: string
          end_date?: string | null
          id?: string
          name?: string
          notes?: string
          start_date?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cc_clients: {
        Row: {
          company: string
          created_at: string
          email: string
          id: string
          name: string
          notes: string
          phone: string
          product_line: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          company?: string
          created_at?: string
          email?: string
          id?: string
          name?: string
          notes?: string
          phone?: string
          product_line?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          company?: string
          created_at?: string
          email?: string
          id?: string
          name?: string
          notes?: string
          phone?: string
          product_line?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cc_notes: {
        Row: {
          body: string
          color: string
          created_at: string
          id: string
          pinned: boolean
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          body?: string
          color?: string
          created_at?: string
          id?: string
          pinned?: boolean
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          color?: string
          created_at?: string
          id?: string
          pinned?: boolean
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cc_notes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
        ]
      }
      cc_playbooks: {
        Row: {
          badge: string
          color: string
          created_at: string
          description: string
          file_size: number
          icon: string
          id: string
          storage_path: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          badge?: string
          color?: string
          created_at?: string
          description?: string
          file_size?: number
          icon?: string
          id?: string
          storage_path: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          badge?: string
          color?: string
          created_at?: string
          description?: string
          file_size?: number
          icon?: string
          id?: string
          storage_path?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cc_products: {
        Row: {
          created_at: string
          description: string
          id: string
          name: string
          notes: string
          slug: string
          sort_order: number
          status: string
          updated_at: string
          url: string
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string
          id?: string
          name: string
          notes?: string
          slug: string
          sort_order?: number
          status?: string
          updated_at?: string
          url?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          name?: string
          notes?: string
          slug?: string
          sort_order?: number
          status?: string
          updated_at?: string
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      cc_projects: {
        Row: {
          color: string
          created_at: string
          description: string
          id: string
          name: string
          notes: string
          sort_order: number
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          color?: string
          created_at?: string
          description?: string
          id?: string
          name?: string
          notes?: string
          sort_order?: number
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          description?: string
          id?: string
          name?: string
          notes?: string
          sort_order?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cc_projects_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
        ]
      }
      cc_social_links: {
        Row: {
          created_at: string | null
          id: string
          name: string
          notes: string | null
          platform: string
          updated_at: string | null
          url: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          name: string
          notes?: string | null
          platform?: string
          updated_at?: string | null
          url: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string
          notes?: string | null
          platform?: string
          updated_at?: string | null
          url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cc_social_links_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
        ]
      }
      cc_tasks: {
        Row: {
          created_at: string
          due_date: string | null
          id: string
          notes: string
          sort_order: number
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          due_date?: string | null
          id?: string
          notes?: string
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          due_date?: string | null
          id?: string
          notes?: string
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cc_tasks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
        ]
      }
      client_intel_findings: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          category: string
          confidence: number
          created_at: string
          evidence: string | null
          finding: string
          id: string
          intel_run_id: string
          is_inferred: boolean
          rejected_at: string | null
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          category: string
          confidence?: number
          created_at?: string
          evidence?: string | null
          finding: string
          id?: string
          intel_run_id: string
          is_inferred?: boolean
          rejected_at?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          category?: string
          confidence?: number
          created_at?: string
          evidence?: string | null
          finding?: string
          id?: string
          intel_run_id?: string
          is_inferred?: boolean
          rejected_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_intel_findings_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_intel_findings_intel_run_id_fkey"
            columns: ["intel_run_id"]
            isOneToOne: false
            referencedRelation: "client_intel_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      client_intel_runs: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          client_id: string | null
          confidence: number
          created_at: string
          error_text: string | null
          id: string
          org_id: string
          proposal_id: string | null
          requires_approval: boolean
          source_mode: string
          status: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          client_id?: string | null
          confidence?: number
          created_at?: string
          error_text?: string | null
          id?: string
          org_id: string
          proposal_id?: string | null
          requires_approval?: boolean
          source_mode: string
          status?: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          client_id?: string | null
          confidence?: number
          created_at?: string
          error_text?: string | null
          id?: string
          org_id?: string
          proposal_id?: string | null
          requires_approval?: boolean
          source_mode?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_intel_runs_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_intel_runs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_intel_runs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_intel_runs_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      client_intel_sources: {
        Row: {
          fetched_at: string
          id: string
          intel_run_id: string
          raw_text: string | null
          source_title: string | null
          source_type: string
          source_url: string | null
          trust_level: string
        }
        Insert: {
          fetched_at?: string
          id?: string
          intel_run_id: string
          raw_text?: string | null
          source_title?: string | null
          source_type: string
          source_url?: string | null
          trust_level?: string
        }
        Update: {
          fetched_at?: string
          id?: string
          intel_run_id?: string
          raw_text?: string | null
          source_title?: string | null
          source_type?: string
          source_url?: string | null
          trust_level?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_intel_sources_intel_run_id_fkey"
            columns: ["intel_run_id"]
            isOneToOne: false
            referencedRelation: "client_intel_runs"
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
          external_id: string | null
          id: string
          org_id: string
          psychographics: Json | null
          source_document_id: string | null
          source_id: string | null
          updated_at: string | null
        }
        Insert: {
          client_id?: string | null
          client_name: string
          deal_history?: Json | null
          embedding?: string | null
          external_id?: string | null
          id?: string
          org_id: string
          psychographics?: Json | null
          source_document_id?: string | null
          source_id?: string | null
          updated_at?: string | null
        }
        Update: {
          client_id?: string | null
          client_name?: string
          deal_history?: Json | null
          embedding?: string | null
          external_id?: string | null
          id?: string
          org_id?: string
          psychographics?: Json | null
          source_document_id?: string | null
          source_id?: string | null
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
          {
            foreignKeyName: "client_intelligence_source_document_id_fkey"
            columns: ["source_document_id"]
            isOneToOne: false
            referencedRelation: "source_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_intelligence_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "connected_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      client_memory: {
        Row: {
          approved_at: string
          approved_by: string
          client_id: string
          created_at: string
          id: string
          label: string
          memory_type: string
          org_id: string
          source_intel_finding_id: string | null
          value: Json
        }
        Insert: {
          approved_at?: string
          approved_by: string
          client_id: string
          created_at?: string
          id?: string
          label: string
          memory_type: string
          org_id: string
          source_intel_finding_id?: string | null
          value: Json
        }
        Update: {
          approved_at?: string
          approved_by?: string
          client_id?: string
          created_at?: string
          id?: string
          label?: string
          memory_type?: string
          org_id?: string
          source_intel_finding_id?: string | null
          value?: Json
        }
        Relationships: [
          {
            foreignKeyName: "client_memory_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_memory_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_memory_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_memory_source_intel_finding_id_fkey"
            columns: ["source_intel_finding_id"]
            isOneToOne: false
            referencedRelation: "client_intel_findings"
            referencedColumns: ["id"]
          },
        ]
      }
      client_quotes: {
        Row: {
          client_id: string | null
          created_at: string
          deposit_paid: boolean
          discounted_quote: number | null
          id: string
          org_id: string
          photo_path: string | null
          quote_type: string
          service: string | null
          service_description: string | null
          signature_path: string | null
          status: string
          updated_at: string
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          deposit_paid?: boolean
          discounted_quote?: number | null
          id?: string
          org_id: string
          photo_path?: string | null
          quote_type?: string
          service?: string | null
          service_description?: string | null
          signature_path?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          deposit_paid?: boolean
          discounted_quote?: number | null
          id?: string
          org_id?: string
          photo_path?: string | null
          quote_type?: string
          service?: string | null
          service_description?: string | null
          signature_path?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_quotes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_quotes_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          company: string | null
          created_at: string | null
          email: string | null
          id: string
          location: string | null
          name: string
          notes: string | null
          org_id: string
          phone: string | null
          prospect: boolean
          service_category: string | null
          status: string | null
          type: string
          updated_at: string | null
          website_url: string | null
        }
        Insert: {
          company?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          location?: string | null
          name: string
          notes?: string | null
          org_id: string
          phone?: string | null
          prospect?: boolean
          service_category?: string | null
          status?: string | null
          type?: string
          updated_at?: string | null
          website_url?: string | null
        }
        Update: {
          company?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          location?: string | null
          name?: string
          notes?: string | null
          org_id?: string
          phone?: string | null
          prospect?: boolean
          service_category?: string | null
          status?: string | null
          type?: string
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
      connected_sources: {
        Row: {
          access_token_vault_id: string | null
          connected_by: string
          created_at: string
          display_name: string
          id: string
          last_synced_at: string | null
          mcp_server_url: string | null
          oauth_state: string | null
          org_id: string
          provider: string
          provider_metadata: Json
          refresh_token_vault_id: string | null
          scopes: string[] | null
          status: string
          status_message: string | null
          token_expires_at: string | null
          updated_at: string
        }
        Insert: {
          access_token_vault_id?: string | null
          connected_by: string
          created_at?: string
          display_name: string
          id?: string
          last_synced_at?: string | null
          mcp_server_url?: string | null
          oauth_state?: string | null
          org_id: string
          provider: string
          provider_metadata?: Json
          refresh_token_vault_id?: string | null
          scopes?: string[] | null
          status?: string
          status_message?: string | null
          token_expires_at?: string | null
          updated_at?: string
        }
        Update: {
          access_token_vault_id?: string | null
          connected_by?: string
          created_at?: string
          display_name?: string
          id?: string
          last_synced_at?: string | null
          mcp_server_url?: string | null
          oauth_state?: string | null
          org_id?: string
          provider?: string
          provider_metadata?: Json
          refresh_token_vault_id?: string | null
          scopes?: string[] | null
          status?: string
          status_message?: string | null
          token_expires_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "connected_sources_connected_by_fkey"
            columns: ["connected_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "connected_sources_org_id_fkey"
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
          effective_on: string | null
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
          published_branding: Json | null
          revision_rate: string
          revision_rounds: number
          scope_deliverables: Json
          scope_description: string
          signed_date: string | null
          signed_on: string | null
          slug: string | null
          status: string
          template_id: string | null
          termination_notice_days: number
          timeline_days: string
          title: string
          total_value: string
          total_value_amount: number | null
          updated_at: string
        }
        Insert: {
          client_id?: string | null
          client_name?: string
          confidentiality_years?: number
          created_at?: string
          effective_date?: string | null
          effective_on?: string | null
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
          published_branding?: Json | null
          revision_rate?: string
          revision_rounds?: number
          scope_deliverables?: Json
          scope_description?: string
          signed_date?: string | null
          signed_on?: string | null
          slug?: string | null
          status?: string
          template_id?: string | null
          termination_notice_days?: number
          timeline_days?: string
          title?: string
          total_value?: string
          total_value_amount?: number | null
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          client_name?: string
          confidentiality_years?: number
          created_at?: string
          effective_date?: string | null
          effective_on?: string | null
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
          published_branding?: Json | null
          revision_rate?: string
          revision_rounds?: number
          scope_deliverables?: Json
          scope_description?: string
          signed_date?: string | null
          signed_on?: string | null
          slug?: string | null
          status?: string
          template_id?: string | null
          termination_notice_days?: number
          timeline_days?: string
          title?: string
          total_value?: string
          total_value_amount?: number | null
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
          {
            foreignKeyName: "contracts_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "templates"
            referencedColumns: ["id"]
          },
        ]
      }
      deposits: {
        Row: {
          amount_cents: number
          application_fee_cents: number | null
          buyer_email: string | null
          created_at: string
          currency: string
          failure_code: string | null
          failure_message: string | null
          id: string
          org_id: string
          paid_at: string | null
          payment_method: string | null
          proposal_id: string
          status: string
          stripe_payment_intent_id: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          application_fee_cents?: number | null
          buyer_email?: string | null
          created_at?: string
          currency?: string
          failure_code?: string | null
          failure_message?: string | null
          id?: string
          org_id: string
          paid_at?: string | null
          payment_method?: string | null
          proposal_id: string
          status?: string
          stripe_payment_intent_id: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          application_fee_cents?: number | null
          buyer_email?: string | null
          created_at?: string
          currency?: string
          failure_code?: string | null
          failure_message?: string | null
          id?: string
          org_id?: string
          paid_at?: string | null
          payment_method?: string | null
          proposal_id?: string
          status?: string
          stripe_payment_intent_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deposits_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deposits_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: true
            referencedRelation: "proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      document_share_links: {
        Row: {
          access_code_hash: string | null
          created_at: string
          created_by: string | null
          document_id: string
          document_type: string
          document_version_id: string | null
          expires_at: string | null
          id: string
          max_views: number | null
          org_id: string
          recipient_email: string | null
          recipient_name: string | null
          require_access_code: boolean
          require_email_verification: boolean
          revoked_at: string | null
          revoked_by: string | null
          status: string
          token_hash: string
          view_count: number
        }
        Insert: {
          access_code_hash?: string | null
          created_at?: string
          created_by?: string | null
          document_id: string
          document_type: string
          document_version_id?: string | null
          expires_at?: string | null
          id?: string
          max_views?: number | null
          org_id: string
          recipient_email?: string | null
          recipient_name?: string | null
          require_access_code?: boolean
          require_email_verification?: boolean
          revoked_at?: string | null
          revoked_by?: string | null
          status?: string
          token_hash: string
          view_count?: number
        }
        Update: {
          access_code_hash?: string | null
          created_at?: string
          created_by?: string | null
          document_id?: string
          document_type?: string
          document_version_id?: string | null
          expires_at?: string | null
          id?: string
          max_views?: number | null
          org_id?: string
          recipient_email?: string | null
          recipient_name?: string | null
          require_access_code?: boolean
          require_email_verification?: boolean
          revoked_at?: string | null
          revoked_by?: string | null
          status?: string
          token_hash?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "document_share_links_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_share_links_document_version_id_fkey"
            columns: ["document_version_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_share_links_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_share_links_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
        ]
      }
      document_signatures: {
        Row: {
          certificate_sha256: string | null
          certificate_storage_key: string | null
          consent_snapshot: Json
          document_version_id: string
          id: string
          ip_address: string | null
          org_id: string
          signature_image_storage_key: string | null
          signature_request_id: string
          signature_text: string | null
          signature_type: string
          signed_at: string
          signed_pdf_sha256: string | null
          signed_pdf_storage_key: string | null
          signer_company: string | null
          signer_email: string
          signer_name: string
          signer_title: string | null
          user_agent: string | null
        }
        Insert: {
          certificate_sha256?: string | null
          certificate_storage_key?: string | null
          consent_snapshot: Json
          document_version_id: string
          id?: string
          ip_address?: string | null
          org_id: string
          signature_image_storage_key?: string | null
          signature_request_id: string
          signature_text?: string | null
          signature_type?: string
          signed_at?: string
          signed_pdf_sha256?: string | null
          signed_pdf_storage_key?: string | null
          signer_company?: string | null
          signer_email: string
          signer_name: string
          signer_title?: string | null
          user_agent?: string | null
        }
        Update: {
          certificate_sha256?: string | null
          certificate_storage_key?: string | null
          consent_snapshot?: Json
          document_version_id?: string
          id?: string
          ip_address?: string | null
          org_id?: string
          signature_image_storage_key?: string | null
          signature_request_id?: string
          signature_text?: string | null
          signature_type?: string
          signed_at?: string
          signed_pdf_sha256?: string | null
          signed_pdf_storage_key?: string | null
          signer_company?: string | null
          signer_email?: string
          signer_name?: string
          signer_title?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "document_signatures_document_version_id_fkey"
            columns: ["document_version_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_signatures_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_signatures_signature_request_id_fkey"
            columns: ["signature_request_id"]
            isOneToOne: false
            referencedRelation: "signature_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      document_versions: {
        Row: {
          content_sha256: string | null
          created_at: string
          created_by: string | null
          document_id: string
          document_type: string
          html_snapshot: string | null
          id: string
          json_snapshot: Json
          org_id: string
          pdf_sha256: string | null
          pdf_storage_key: string | null
          status: string
          title: string
          version_number: number
        }
        Insert: {
          content_sha256?: string | null
          created_at?: string
          created_by?: string | null
          document_id: string
          document_type: string
          html_snapshot?: string | null
          id?: string
          json_snapshot?: Json
          org_id: string
          pdf_sha256?: string | null
          pdf_storage_key?: string | null
          status?: string
          title: string
          version_number: number
        }
        Update: {
          content_sha256?: string | null
          created_at?: string
          created_by?: string | null
          document_id?: string
          document_type?: string
          html_snapshot?: string | null
          id?: string
          json_snapshot?: Json
          org_id?: string
          pdf_sha256?: string | null
          pdf_storage_key?: string | null
          status?: string
          title?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "document_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_versions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ingestion_jobs: {
        Row: {
          completed_at: string | null
          created_at: string
          error_details: Json | null
          error_message: string | null
          id: string
          items_failed: number
          items_processed: number
          items_succeeded: number
          items_total: number | null
          job_type: string
          org_id: string
          source_id: string
          started_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_details?: Json | null
          error_message?: string | null
          id?: string
          items_failed?: number
          items_processed?: number
          items_succeeded?: number
          items_total?: number | null
          job_type?: string
          org_id: string
          source_id: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_details?: Json | null
          error_message?: string | null
          id?: string
          items_failed?: number
          items_processed?: number
          items_succeeded?: number
          items_total?: number | null
          job_type?: string
          org_id?: string
          source_id?: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ingestion_jobs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ingestion_jobs_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "connected_sources"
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
        Relationships: [
          {
            foreignKeyName: "invite_codes_used_by_fkey"
            columns: ["used_by"]
            isOneToOne: false
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount_cents: number
          contract_id: string | null
          created_at: string
          currency: string
          id: string
          invoice_url: string | null
          org_id: string
          period_end: string | null
          period_start: string | null
          proposal_id: string | null
          status: string
          stripe_invoice_id: string | null
          subscription_id: string | null
        }
        Insert: {
          amount_cents: number
          contract_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          invoice_url?: string | null
          org_id: string
          period_end?: string | null
          period_start?: string | null
          proposal_id?: string | null
          status?: string
          stripe_invoice_id?: string | null
          subscription_id?: string | null
        }
        Update: {
          amount_cents?: number
          contract_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          invoice_url?: string | null
          org_id?: string
          period_end?: string | null
          period_start?: string | null
          proposal_id?: string | null
          status?: string
          stripe_invoice_id?: string | null
          subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      job_events: {
        Row: {
          agent: string
          created_at: string
          evidence: string | null
          id: string
          job_id: string
          message: string
          org_id: string
        }
        Insert: {
          agent: string
          created_at?: string
          evidence?: string | null
          id?: string
          job_id: string
          message: string
          org_id: string
        }
        Update: {
          agent?: string
          created_at?: string
          evidence?: string | null
          id?: string
          job_id?: string
          message?: string
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_events_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_events_org_id_fkey"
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
            foreignKeyName: "jobs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      md_files: {
        Row: {
          category: string | null
          content: string | null
          created_at: string | null
          display_name: string
          file_size: number | null
          filename: string
          id: string
          linked_agent_id: string | null
          storage_path: string | null
          tags: string[] | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          category?: string | null
          content?: string | null
          created_at?: string | null
          display_name: string
          file_size?: number | null
          filename: string
          id?: string
          linked_agent_id?: string | null
          storage_path?: string | null
          tags?: string[] | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          category?: string | null
          content?: string | null
          created_at?: string | null
          display_name?: string
          file_size?: number | null
          filename?: string
          id?: string
          linked_agent_id?: string | null
          storage_path?: string | null
          tags?: string[] | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "md_files_linked_agent_id_fkey"
            columns: ["linked_agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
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
          external_id: string | null
          id: string
          metadata: Json | null
          org_id: string
          source_id: string | null
          updated_at: string
        }
        Insert: {
          content_text: string
          content_type: string
          created_at?: string | null
          embedding?: string | null
          external_id?: string | null
          id?: string
          metadata?: Json | null
          org_id: string
          source_id?: string | null
          updated_at?: string
        }
        Update: {
          content_text?: string
          content_type?: string
          created_at?: string | null
          embedding?: string | null
          external_id?: string | null
          id?: string
          metadata?: Json | null
          org_id?: string
          source_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_brain_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_brain_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "connected_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      org_brain_section_reviews: {
        Row: {
          content_type: string
          org_id: string
          reviewed_at: string
          reviewed_by: string | null
        }
        Insert: {
          content_type: string
          org_id: string
          reviewed_at?: string
          reviewed_by?: string | null
        }
        Update: {
          content_type?: string
          org_id?: string
          reviewed_at?: string
          reviewed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "org_brain_section_reviews_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_brain_section_reviews_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "recent_signups"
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
          accepted_payment_methods: Json
          ai_enabled: boolean
          balance_due_trigger: string
          branding: Json
          chatbot_instructions: string | null
          completed_onboarding: boolean
          created_at: string
          custom_domain: string | null
          deposit_default_fixed_cents: number | null
          deposit_default_percent: number | null
          deposit_policy_type: string
          id: string
          intelligence_source: string | null
          is_test: boolean
          max_contracts: number
          max_members: number
          max_proposals: number
          name: string
          pass_surcharge_to_buyer: boolean
          plan: string
          public_links_enabled: boolean
          require_signing_email_verification: boolean
          rfp_requires_human_approval: boolean
          signing_enabled: boolean
          slug: string
          status: string
          stripe_account_id: string | null
          stripe_account_status: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          tax_mode: string
          updated_at: string
          website_url: string | null
        }
        Insert: {
          accepted_payment_methods?: Json
          ai_enabled?: boolean
          balance_due_trigger?: string
          branding?: Json
          chatbot_instructions?: string | null
          completed_onboarding?: boolean
          created_at?: string
          custom_domain?: string | null
          deposit_default_fixed_cents?: number | null
          deposit_default_percent?: number | null
          deposit_policy_type?: string
          id?: string
          intelligence_source?: string | null
          is_test?: boolean
          max_contracts?: number
          max_members?: number
          max_proposals?: number
          name: string
          pass_surcharge_to_buyer?: boolean
          plan?: string
          public_links_enabled?: boolean
          require_signing_email_verification?: boolean
          rfp_requires_human_approval?: boolean
          signing_enabled?: boolean
          slug: string
          status?: string
          stripe_account_id?: string | null
          stripe_account_status?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tax_mode?: string
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          accepted_payment_methods?: Json
          ai_enabled?: boolean
          balance_due_trigger?: string
          branding?: Json
          chatbot_instructions?: string | null
          completed_onboarding?: boolean
          created_at?: string
          custom_domain?: string | null
          deposit_default_fixed_cents?: number | null
          deposit_default_percent?: number | null
          deposit_policy_type?: string
          id?: string
          intelligence_source?: string | null
          is_test?: boolean
          max_contracts?: number
          max_members?: number
          max_proposals?: number
          name?: string
          pass_surcharge_to_buyer?: boolean
          plan?: string
          public_links_enabled?: boolean
          require_signing_email_verification?: boolean
          rfp_requires_human_approval?: boolean
          signing_enabled?: boolean
          slug?: string
          status?: string
          stripe_account_id?: string | null
          stripe_account_status?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tax_mode?: string
          updated_at?: string
          website_url?: string | null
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
      pipeline_runs: {
        Row: {
          created_at: string | null
          current_stage: number | null
          description: string | null
          id: string
          stages: Json | null
          status: string | null
          title: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          current_stage?: number | null
          description?: string | null
          id?: string
          stages?: Json | null
          status?: string | null
          title: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          current_stage?: number | null
          description?: string | null
          id?: string
          stages?: Json | null
          status?: string | null
          title?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          active_org_id: string | null
          avatar_url: string | null
          completed_welcome_tour: boolean
          created_at: string
          full_name: string
          id: string
          updated_at: string
        }
        Insert: {
          active_org_id?: string | null
          avatar_url?: string | null
          completed_welcome_tour?: boolean
          created_at?: string
          full_name?: string
          id: string
          updated_at?: string
        }
        Update: {
          active_org_id?: string | null
          avatar_url?: string | null
          completed_welcome_tour?: boolean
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
          {
            foreignKeyName: "profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
        ]
      }
      proposal_context: {
        Row: {
          answers: Json
          created_at: string | null
          id: string
          org_id: string
          proposal_id: string
          updated_at: string | null
        }
        Insert: {
          answers?: Json
          created_at?: string | null
          id?: string
          org_id: string
          proposal_id: string
          updated_at?: string | null
        }
        Update: {
          answers?: Json
          created_at?: string | null
          id?: string
          org_id?: string
          proposal_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "proposal_context_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposal_context_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      proposal_uploads: {
        Row: {
          byte_size: number
          created_at: string
          created_by: string
          filename: string
          id: string
          mime_type: string
          org_id: string
          proposal_id: string | null
          storage_key: string
          upload_session_id: string
        }
        Insert: {
          byte_size: number
          created_at?: string
          created_by: string
          filename: string
          id?: string
          mime_type: string
          org_id: string
          proposal_id?: string | null
          storage_key: string
          upload_session_id: string
        }
        Update: {
          byte_size?: number
          created_at?: string
          created_by?: string
          filename?: string
          id?: string
          mime_type?: string
          org_id?: string
          proposal_id?: string | null
          storage_key?: string
          upload_session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "proposal_uploads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposal_uploads_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposal_uploads_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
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
          {
            foreignKeyName: "proposal_versions_saved_by_fkey"
            columns: ["saved_by"]
            isOneToOne: false
            referencedRelation: "recent_signups"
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
          deposit_amount_cents: number | null
          deposit_paid_at: string | null
          document_url: string | null
          executive_summary: Json
          features: Json
          generated_by_brain: boolean | null
          id: string
          images: Json | null
          is_rfp: boolean
          needs_human_review: boolean | null
          next_steps: Json
          org_id: string
          prepared_for: string
          pricing: Json
          problem_section: Json
          project_name: string
          proposal_date: string | null
          published_branding: Json | null
          requirements_context: string | null
          sections: Json | null
          sections_included: Json | null
          signature_path: string | null
          signed_at: string | null
          signed_pdf_storage_key: string | null
          slug: string | null
          status: string
          stripe_payment_intent_id: string | null
          subtitle: string
          tech_stack: Json
          template_id: string | null
          template_labels: Json | null
          timeline: Json
          total_amount_cents: number | null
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
          deposit_amount_cents?: number | null
          deposit_paid_at?: string | null
          document_url?: string | null
          executive_summary?: Json
          features?: Json
          generated_by_brain?: boolean | null
          id?: string
          images?: Json | null
          is_rfp?: boolean
          needs_human_review?: boolean | null
          next_steps?: Json
          org_id: string
          prepared_for?: string
          pricing?: Json
          problem_section?: Json
          project_name: string
          proposal_date?: string | null
          published_branding?: Json | null
          requirements_context?: string | null
          sections?: Json | null
          sections_included?: Json | null
          signature_path?: string | null
          signed_at?: string | null
          signed_pdf_storage_key?: string | null
          slug?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          subtitle?: string
          tech_stack?: Json
          template_id?: string | null
          template_labels?: Json | null
          timeline?: Json
          total_amount_cents?: number | null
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
          deposit_amount_cents?: number | null
          deposit_paid_at?: string | null
          document_url?: string | null
          executive_summary?: Json
          features?: Json
          generated_by_brain?: boolean | null
          id?: string
          images?: Json | null
          is_rfp?: boolean
          needs_human_review?: boolean | null
          next_steps?: Json
          org_id?: string
          prepared_for?: string
          pricing?: Json
          problem_section?: Json
          project_name?: string
          proposal_date?: string | null
          published_branding?: Json | null
          requirements_context?: string | null
          sections?: Json | null
          sections_included?: Json | null
          signature_path?: string | null
          signed_at?: string | null
          signed_pdf_storage_key?: string | null
          slug?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          subtitle?: string
          tech_stack?: Json
          template_id?: string | null
          template_labels?: Json | null
          timeline?: Json
          total_amount_cents?: number | null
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
          {
            foreignKeyName: "proposals_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "templates"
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
      rfp_compliance_reviews: {
        Row: {
          created_at: string
          exceptions: Json
          id: string
          mandatory_requirements: Json
          org_id: string
          proposal_id: string | null
          required_attachments: Json
          required_format: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          risk_flags: Json
          source_upload_id: string | null
          status: string
          submission_deadline: string | null
        }
        Insert: {
          created_at?: string
          exceptions?: Json
          id?: string
          mandatory_requirements?: Json
          org_id: string
          proposal_id?: string | null
          required_attachments?: Json
          required_format?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          risk_flags?: Json
          source_upload_id?: string | null
          status?: string
          submission_deadline?: string | null
        }
        Update: {
          created_at?: string
          exceptions?: Json
          id?: string
          mandatory_requirements?: Json
          org_id?: string
          proposal_id?: string | null
          required_attachments?: Json
          required_format?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          risk_flags?: Json
          source_upload_id?: string | null
          status?: string
          submission_deadline?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rfp_compliance_reviews_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rfp_compliance_reviews_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rfp_compliance_reviews_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rfp_compliance_reviews_source_upload_id_fkey"
            columns: ["source_upload_id"]
            isOneToOne: false
            referencedRelation: "proposal_uploads"
            referencedColumns: ["id"]
          },
        ]
      }
      rfp_requirements: {
        Row: {
          brain_confidence: number | null
          category: string
          code: string
          created_at: string
          evidence: string | null
          id: string
          mapped_section: string | null
          org_id: string
          proposal_id: string
          requirement: string
          status: string
          updated_at: string
        }
        Insert: {
          brain_confidence?: number | null
          category: string
          code: string
          created_at?: string
          evidence?: string | null
          id?: string
          mapped_section?: string | null
          org_id: string
          proposal_id: string
          requirement: string
          status?: string
          updated_at?: string
        }
        Update: {
          brain_confidence?: number | null
          category?: string
          code?: string
          created_at?: string
          evidence?: string | null
          id?: string
          mapped_section?: string | null
          org_id?: string
          proposal_id?: string
          requirement?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rfp_requirements_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rfp_requirements_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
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
      settings: {
        Row: {
          category: string
          created_at: string | null
          id: string
          key: string
          updated_at: string | null
          user_id: string
          value: Json
        }
        Insert: {
          category: string
          created_at?: string | null
          id?: string
          key: string
          updated_at?: string | null
          user_id: string
          value?: Json
        }
        Update: {
          category?: string
          created_at?: string | null
          id?: string
          key?: string
          updated_at?: string | null
          user_id?: string
          value?: Json
        }
        Relationships: []
      }
      signature_events: {
        Row: {
          created_at: string
          document_version_id: string
          event_metadata: Json
          event_type: string
          id: string
          ip_address: string | null
          org_id: string
          referrer: string | null
          signature_request_id: string
          user_agent: string | null
        }
        Insert: {
          created_at?: string
          document_version_id: string
          event_metadata?: Json
          event_type: string
          id?: string
          ip_address?: string | null
          org_id: string
          referrer?: string | null
          signature_request_id: string
          user_agent?: string | null
        }
        Update: {
          created_at?: string
          document_version_id?: string
          event_metadata?: Json
          event_type?: string
          id?: string
          ip_address?: string | null
          org_id?: string
          referrer?: string | null
          signature_request_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "signature_events_document_version_id_fkey"
            columns: ["document_version_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signature_events_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signature_events_signature_request_id_fkey"
            columns: ["signature_request_id"]
            isOneToOne: false
            referencedRelation: "signature_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      signature_requests: {
        Row: {
          consented_at: string | null
          created_at: string
          created_by: string | null
          declined_at: string | null
          document_id: string
          document_type: string
          document_version_id: string
          id: string
          org_id: string
          sent_at: string | null
          share_link_id: string | null
          signed_at: string | null
          signer_company: string | null
          signer_email: string
          signer_name: string | null
          signer_title: string | null
          status: string
          viewed_at: string | null
        }
        Insert: {
          consented_at?: string | null
          created_at?: string
          created_by?: string | null
          declined_at?: string | null
          document_id: string
          document_type: string
          document_version_id: string
          id?: string
          org_id: string
          sent_at?: string | null
          share_link_id?: string | null
          signed_at?: string | null
          signer_company?: string | null
          signer_email: string
          signer_name?: string | null
          signer_title?: string | null
          status?: string
          viewed_at?: string | null
        }
        Update: {
          consented_at?: string | null
          created_at?: string
          created_by?: string | null
          declined_at?: string | null
          document_id?: string
          document_type?: string
          document_version_id?: string
          id?: string
          org_id?: string
          sent_at?: string | null
          share_link_id?: string | null
          signed_at?: string | null
          signer_company?: string | null
          signer_email?: string
          signer_name?: string | null
          signer_title?: string | null
          status?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "signature_requests_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signature_requests_document_version_id_fkey"
            columns: ["document_version_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signature_requests_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signature_requests_share_link_id_fkey"
            columns: ["share_link_id"]
            isOneToOne: false
            referencedRelation: "document_share_links"
            referencedColumns: ["id"]
          },
        ]
      }
      source_attribution: {
        Row: {
          agent_role: string | null
          client_intelligence_id: string | null
          created_at: string
          id: string
          org_brain_id: string | null
          org_id: string
          proposal_id: string
          relevance_score: number | null
          section_name: string | null
        }
        Insert: {
          agent_role?: string | null
          client_intelligence_id?: string | null
          created_at?: string
          id?: string
          org_brain_id?: string | null
          org_id: string
          proposal_id: string
          relevance_score?: number | null
          section_name?: string | null
        }
        Update: {
          agent_role?: string | null
          client_intelligence_id?: string | null
          created_at?: string
          id?: string
          org_brain_id?: string | null
          org_id?: string
          proposal_id?: string
          relevance_score?: number | null
          section_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "source_attribution_client_intelligence_id_fkey"
            columns: ["client_intelligence_id"]
            isOneToOne: false
            referencedRelation: "client_intelligence"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_attribution_org_brain_id_fkey"
            columns: ["org_brain_id"]
            isOneToOne: false
            referencedRelation: "org_brain"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_attribution_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_attribution_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      source_documents: {
        Row: {
          client_id: string | null
          created_at: string
          document_type: string
          embedding: string | null
          external_id: string
          id: string
          ingestion_job_id: string | null
          normalized_text: string | null
          org_id: string
          raw_payload: Json
          source_created_at: string | null
          source_id: string
          source_updated_at: string | null
          updated_at: string
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          document_type: string
          embedding?: string | null
          external_id: string
          id?: string
          ingestion_job_id?: string | null
          normalized_text?: string | null
          org_id: string
          raw_payload: Json
          source_created_at?: string | null
          source_id: string
          source_updated_at?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          document_type?: string
          embedding?: string | null
          external_id?: string
          id?: string
          ingestion_job_id?: string | null
          normalized_text?: string | null
          org_id?: string
          raw_payload?: Json
          source_created_at?: string | null
          source_id?: string
          source_updated_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_documents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_documents_ingestion_job_id_fkey"
            columns: ["ingestion_job_id"]
            isOneToOne: false
            referencedRelation: "ingestion_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_documents_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_documents_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "connected_sources"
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
          ai_fill_config: Json | null
          badge: string | null
          created_at: string | null
          data: Json
          description: string | null
          id: string
          industry: string | null
          is_featured: boolean | null
          is_system: boolean | null
          name: string
          org_id: string | null
          project_type: string | null
          sections_config: Json | null
          type: string
          updated_at: string | null
          usage_count: number | null
        }
        Insert: {
          ai_fill_config?: Json | null
          badge?: string | null
          created_at?: string | null
          data?: Json
          description?: string | null
          id?: string
          industry?: string | null
          is_featured?: boolean | null
          is_system?: boolean | null
          name: string
          org_id?: string | null
          project_type?: string | null
          sections_config?: Json | null
          type: string
          updated_at?: string | null
          usage_count?: number | null
        }
        Update: {
          ai_fill_config?: Json | null
          badge?: string | null
          created_at?: string | null
          data?: Json
          description?: string | null
          id?: string
          industry?: string | null
          is_featured?: boolean | null
          is_system?: boolean | null
          name?: string
          org_id?: string | null
          project_type?: string | null
          sections_config?: Json | null
          type?: string
          updated_at?: string | null
          usage_count?: number | null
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
      user_feedback: {
        Row: {
          created_at: string
          feedback_type: string
          id: string
          internal_notes: string | null
          message: string
          org_id: string | null
          page_url: string | null
          resolved_at: string | null
          status: string
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          feedback_type: string
          id?: string
          internal_notes?: string | null
          message: string
          org_id?: string | null
          page_url?: string | null
          resolved_at?: string | null
          status?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          feedback_type?: string
          id?: string
          internal_notes?: string | null
          message?: string
          org_id?: string | null
          page_url?: string | null
          resolved_at?: string | null
          status?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_feedback_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_feedback_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "recent_signups"
            referencedColumns: ["id"]
          },
        ]
      }
      user_skills: {
        Row: {
          context_hints: Json | null
          created_at: string
          created_by: string | null
          emoji: string | null
          id: string
          industry: string | null
          instructions: string | null
          is_pinned: boolean
          last_used_at: string | null
          name: string
          org_id: string
          project_type: string | null
          scope_industry: string | null
          scope_service_id: string | null
          seed_prompt: string | null
          target: string
          template_skeleton: string | null
          updated_at: string
          usage_count: number
          voice_notes: string | null
        }
        Insert: {
          context_hints?: Json | null
          created_at?: string
          created_by?: string | null
          emoji?: string | null
          id?: string
          industry?: string | null
          instructions?: string | null
          is_pinned?: boolean
          last_used_at?: string | null
          name: string
          org_id: string
          project_type?: string | null
          scope_industry?: string | null
          scope_service_id?: string | null
          seed_prompt?: string | null
          target: string
          template_skeleton?: string | null
          updated_at?: string
          usage_count?: number
          voice_notes?: string | null
        }
        Update: {
          context_hints?: Json | null
          created_at?: string
          created_by?: string | null
          emoji?: string | null
          id?: string
          industry?: string | null
          instructions?: string | null
          is_pinned?: boolean
          last_used_at?: string | null
          name?: string
          org_id?: string
          project_type?: string | null
          scope_industry?: string | null
          scope_service_id?: string | null
          seed_prompt?: string | null
          target?: string
          template_skeleton?: string | null
          updated_at?: string
          usage_count?: number
          voice_notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_skills_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_skills_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_skills_scope_service_id_fkey"
            columns: ["scope_service_id"]
            isOneToOne: false
            referencedRelation: "services"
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
      recent_signups: {
        Row: {
          created_at: string | null
          email: string | null
          id: string | null
        }
        Relationships: []
      }
      signup_daily: {
        Row: {
          signup_day: string | null
          signups: number | null
        }
        Relationships: []
      }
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
          deposit_amount_cents: number | null
          deposit_paid_at: string | null
          document_url: string | null
          executive_summary: Json
          features: Json
          generated_by_brain: boolean | null
          id: string
          images: Json | null
          is_rfp: boolean
          needs_human_review: boolean | null
          next_steps: Json
          org_id: string
          prepared_for: string
          pricing: Json
          problem_section: Json
          project_name: string
          proposal_date: string | null
          published_branding: Json | null
          requirements_context: string | null
          sections: Json | null
          sections_included: Json | null
          signature_path: string | null
          signed_at: string | null
          signed_pdf_storage_key: string | null
          slug: string | null
          status: string
          stripe_payment_intent_id: string | null
          subtitle: string
          tech_stack: Json
          template_id: string | null
          template_labels: Json | null
          timeline: Json
          total_amount_cents: number | null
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
      get_vault_secret: { Args: { secret_name: string }; Returns: string }
      has_role: { Args: { required_role: string }; Returns: boolean }
      ingestion_archive: {
        Args: { msg_id: number; queue_name: string }
        Returns: boolean
      }
      ingestion_delete: {
        Args: { msg_id: number; queue_name: string }
        Returns: boolean
      }
      ingestion_enqueue: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      ingestion_read: {
        Args: { qty?: number; queue_name: string; vt?: number }
        Returns: {
          enqueued_at: string
          message: Json
          msg_id: number
          read_ct: number
          vt_at: string
        }[]
      }
      match_agent_memory: {
        Args: {
          match_count: number
          match_threshold: number
          query_embedding: string
        }
        Returns: {
          content: string
          id: string
          similarity: number
        }[]
      }
      match_client_intelligence: {
        Args: {
          filter_org_id?: string
          match_count?: number
          match_threshold?: number
          query_embedding: string
        }
        Returns: {
          client_name: string
          deal_history: Json
          id: string
          org_id: string
          psychographics: Json
          similarity: number
        }[]
      }
      match_source_documents: {
        Args: {
          filter_org_id?: string
          filter_source_id?: string
          match_count?: number
          min_similarity?: number
          query_embedding: string
        }
        Returns: {
          document_type: string
          external_id: string
          id: string
          normalized_text: string
          org_id: string
          similarity: number
          source_id: string
        }[]
      }
      refresh_signup_daily: { Args: never; Returns: undefined }
      update_deal_outcome: {
        Args: { p_org_id: string; p_outcome: string; p_proposal_id: string }
        Returns: undefined
      }
      user_org_ids: { Args: never; Returns: string[] }
      vault_read_secret: { Args: { secret_id: string }; Returns: string }
      vault_store_secret: {
        Args: { secret_name?: string; secret_value: string }
        Returns: string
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
  storage: {
    Tables: {
      buckets: {
        Row: {
          allowed_mime_types: string[] | null
          avif_autodetection: boolean | null
          created_at: string | null
          file_size_limit: number | null
          id: string
          name: string
          owner: string | null
          owner_id: string | null
          public: boolean | null
          type: Database["storage"]["Enums"]["buckettype"]
          updated_at: string | null
        }
        Insert: {
          allowed_mime_types?: string[] | null
          avif_autodetection?: boolean | null
          created_at?: string | null
          file_size_limit?: number | null
          id: string
          name: string
          owner?: string | null
          owner_id?: string | null
          public?: boolean | null
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string | null
        }
        Update: {
          allowed_mime_types?: string[] | null
          avif_autodetection?: boolean | null
          created_at?: string | null
          file_size_limit?: number | null
          id?: string
          name?: string
          owner?: string | null
          owner_id?: string | null
          public?: boolean | null
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string | null
        }
        Relationships: []
      }
      buckets_analytics: {
        Row: {
          created_at: string
          deleted_at: string | null
          format: string
          id: string
          name: string
          type: Database["storage"]["Enums"]["buckettype"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          format?: string
          id?: string
          name: string
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          format?: string
          id?: string
          name?: string
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string
        }
        Relationships: []
      }
      buckets_vectors: {
        Row: {
          created_at: string
          id: string
          type: Database["storage"]["Enums"]["buckettype"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          id: string
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string
        }
        Relationships: []
      }
      migrations: {
        Row: {
          executed_at: string | null
          hash: string
          id: number
          name: string
        }
        Insert: {
          executed_at?: string | null
          hash: string
          id: number
          name: string
        }
        Update: {
          executed_at?: string | null
          hash?: string
          id?: number
          name?: string
        }
        Relationships: []
      }
      objects: {
        Row: {
          bucket_id: string | null
          created_at: string | null
          id: string
          last_accessed_at: string | null
          metadata: Json | null
          name: string | null
          owner: string | null
          owner_id: string | null
          path_tokens: string[] | null
          updated_at: string | null
          user_metadata: Json | null
          version: string | null
        }
        Insert: {
          bucket_id?: string | null
          created_at?: string | null
          id?: string
          last_accessed_at?: string | null
          metadata?: Json | null
          name?: string | null
          owner?: string | null
          owner_id?: string | null
          path_tokens?: string[] | null
          updated_at?: string | null
          user_metadata?: Json | null
          version?: string | null
        }
        Update: {
          bucket_id?: string | null
          created_at?: string | null
          id?: string
          last_accessed_at?: string | null
          metadata?: Json | null
          name?: string | null
          owner?: string | null
          owner_id?: string | null
          path_tokens?: string[] | null
          updated_at?: string | null
          user_metadata?: Json | null
          version?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "objects_bucketId_fkey"
            columns: ["bucket_id"]
            isOneToOne: false
            referencedRelation: "buckets"
            referencedColumns: ["id"]
          },
        ]
      }
      s3_multipart_uploads: {
        Row: {
          bucket_id: string
          created_at: string
          id: string
          in_progress_size: number
          key: string
          metadata: Json | null
          owner_id: string | null
          upload_signature: string
          user_metadata: Json | null
          version: string
        }
        Insert: {
          bucket_id: string
          created_at?: string
          id: string
          in_progress_size?: number
          key: string
          metadata?: Json | null
          owner_id?: string | null
          upload_signature: string
          user_metadata?: Json | null
          version: string
        }
        Update: {
          bucket_id?: string
          created_at?: string
          id?: string
          in_progress_size?: number
          key?: string
          metadata?: Json | null
          owner_id?: string | null
          upload_signature?: string
          user_metadata?: Json | null
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "s3_multipart_uploads_bucket_id_fkey"
            columns: ["bucket_id"]
            isOneToOne: false
            referencedRelation: "buckets"
            referencedColumns: ["id"]
          },
        ]
      }
      s3_multipart_uploads_parts: {
        Row: {
          bucket_id: string
          created_at: string
          etag: string
          id: string
          key: string
          owner_id: string | null
          part_number: number
          size: number
          upload_id: string
          version: string
        }
        Insert: {
          bucket_id: string
          created_at?: string
          etag: string
          id?: string
          key: string
          owner_id?: string | null
          part_number: number
          size?: number
          upload_id: string
          version: string
        }
        Update: {
          bucket_id?: string
          created_at?: string
          etag?: string
          id?: string
          key?: string
          owner_id?: string | null
          part_number?: number
          size?: number
          upload_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "s3_multipart_uploads_parts_bucket_id_fkey"
            columns: ["bucket_id"]
            isOneToOne: false
            referencedRelation: "buckets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "s3_multipart_uploads_parts_upload_id_fkey"
            columns: ["upload_id"]
            isOneToOne: false
            referencedRelation: "s3_multipart_uploads"
            referencedColumns: ["id"]
          },
        ]
      }
      vector_indexes: {
        Row: {
          bucket_id: string
          created_at: string
          data_type: string
          dimension: number
          distance_metric: string
          id: string
          metadata_configuration: Json | null
          name: string
          updated_at: string
        }
        Insert: {
          bucket_id: string
          created_at?: string
          data_type: string
          dimension: number
          distance_metric: string
          id?: string
          metadata_configuration?: Json | null
          name: string
          updated_at?: string
        }
        Update: {
          bucket_id?: string
          created_at?: string
          data_type?: string
          dimension?: number
          distance_metric?: string
          id?: string
          metadata_configuration?: Json | null
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vector_indexes_bucket_id_fkey"
            columns: ["bucket_id"]
            isOneToOne: false
            referencedRelation: "buckets_vectors"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      allow_any_operation: {
        Args: { expected_operations: string[] }
        Returns: boolean
      }
      allow_only_operation: {
        Args: { expected_operation: string }
        Returns: boolean
      }
      can_insert_object: {
        Args: { bucketid: string; metadata: Json; name: string; owner: string }
        Returns: undefined
      }
      extension: { Args: { name: string }; Returns: string }
      filename: { Args: { name: string }; Returns: string }
      foldername: { Args: { name: string }; Returns: string[] }
      get_common_prefix: {
        Args: { p_delimiter: string; p_key: string; p_prefix: string }
        Returns: string
      }
      get_size_by_bucket: {
        Args: never
        Returns: {
          bucket_id: string
          size: number
        }[]
      }
      list_multipart_uploads_with_delimiter: {
        Args: {
          bucket_id: string
          delimiter_param: string
          max_keys?: number
          next_key_token?: string
          next_upload_token?: string
          prefix_param: string
        }
        Returns: {
          created_at: string
          id: string
          key: string
        }[]
      }
      list_objects_with_delimiter: {
        Args: {
          _bucket_id: string
          delimiter_param: string
          max_keys?: number
          next_token?: string
          prefix_param: string
          sort_order?: string
          start_after?: string
        }
        Returns: {
          created_at: string
          id: string
          last_accessed_at: string
          metadata: Json
          name: string
          updated_at: string
        }[]
      }
      operation: { Args: never; Returns: string }
      search: {
        Args: {
          bucketname: string
          levels?: number
          limits?: number
          offsets?: number
          prefix: string
          search?: string
          sortcolumn?: string
          sortorder?: string
        }
        Returns: {
          created_at: string
          id: string
          last_accessed_at: string
          metadata: Json
          name: string
          updated_at: string
        }[]
      }
      search_by_timestamp: {
        Args: {
          p_bucket_id: string
          p_level: number
          p_limit: number
          p_prefix: string
          p_sort_column: string
          p_sort_column_after: string
          p_sort_order: string
          p_start_after: string
        }
        Returns: {
          created_at: string
          id: string
          key: string
          last_accessed_at: string
          metadata: Json
          name: string
          updated_at: string
        }[]
      }
      search_v2: {
        Args: {
          bucket_name: string
          levels?: number
          limits?: number
          prefix: string
          sort_column?: string
          sort_column_after?: string
          sort_order?: string
          start_after?: string
        }
        Returns: {
          created_at: string
          id: string
          key: string
          last_accessed_at: string
          metadata: Json
          name: string
          updated_at: string
        }[]
      }
    }
    Enums: {
      buckettype: "STANDARD" | "ANALYTICS" | "VECTOR"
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
  graphql_public: {
    Enums: {},
  },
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
  storage: {
    Enums: {
      buckettype: ["STANDARD", "ANALYTICS", "VECTOR"],
    },
  },
} as const
