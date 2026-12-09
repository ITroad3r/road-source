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
      active_resource_financials: {
        Row: {
          cost_amount: number | null
          currency: string
          pay_type: string
          resource_id: string
          sell_amount: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cost_amount?: number | null
          currency?: string
          pay_type?: string
          resource_id: string
          sell_amount?: number | null
          updated_at?: string
        }
        Update: {
          cost_amount?: number | null
          currency?: string
          pay_type?: string
          resource_id?: string
          sell_amount?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "active_resource_financials_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: true
            referencedRelation: "active_resources"
            referencedColumns: ["id"]
          },
        ]
      }
      active_resources: {
        Row: {
          client_id: string
          contract_type: Database["public"]["Enums"]["contract_type"] | null
          created_at: string
          created_by: string | null
          demand_candidate_id: string | null
          email: string | null
          end_date: string | null
          full_name: string
          id: string
          job_title: string | null
          notes: string | null
          phone: string | null
          start_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          contract_type?: Database["public"]["Enums"]["contract_type"] | null
          created_at?: string
          created_by?: string | null
          demand_candidate_id?: string | null
          email?: string | null
          end_date?: string | null
          full_name: string
          id?: string
          job_title?: string | null
          notes?: string | null
          phone?: string | null
          start_date?: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          contract_type?: Database["public"]["Enums"]["contract_type"] | null
          created_at?: string
          created_by?: string | null
          demand_candidate_id?: string | null
          email?: string | null
          end_date?: string | null
          full_name?: string
          id?: string
          job_title?: string | null
          notes?: string | null
          phone?: string | null
          start_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "active_resources_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "active_resources_demand_candidate_id_fkey"
            columns: ["demand_candidate_id"]
            isOneToOne: true
            referencedRelation: "demand_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_log: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          cv_id: string | null
          demand_candidate_id: string | null
          demand_id: string | null
          id: string
          kind: string
          metadata: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          cv_id?: string | null
          demand_candidate_id?: string | null
          demand_id?: string | null
          id?: string
          kind?: string
          metadata?: Json | null
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          cv_id?: string | null
          demand_candidate_id?: string | null
          demand_id?: string | null
          id?: string
          kind?: string
          metadata?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      candidate_chat_messages: {
        Row: {
          body: string
          created_at: string
          demand_candidate_id: string
          id: string
          room: string
          sender_id: string
          sender_name: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          demand_candidate_id: string
          id?: string
          room: string
          sender_id: string
          sender_name?: string
        }
        Update: {
          body?: string
          created_at?: string
          demand_candidate_id?: string
          id?: string
          room?: string
          sender_id?: string
          sender_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_chat_messages_demand_candidate_id_fkey"
            columns: ["demand_candidate_id"]
            isOneToOne: false
            referencedRelation: "demand_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_chat_reads: {
        Row: {
          demand_candidate_id: string
          last_read_at: string
          room: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          demand_candidate_id: string
          last_read_at?: string
          room: string
          user_id: string
        }
        Update: {
          demand_candidate_id?: string
          last_read_at?: string
          room?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_chat_reads_demand_candidate_id_fkey"
            columns: ["demand_candidate_id"]
            isOneToOne: false
            referencedRelation: "demand_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_dossiers: {
        Row: {
          availability_notes: string | null
          city: string | null
          communicated_at: string | null
          communication_method: string | null
          contact_observations: string | null
          country: string | null
          currency: string
          current_contract_type: string | null
          current_pay: number | null
          current_pay_type: string | null
          demand_candidate_id: string
          employment_status: string | null
          expected_joining_date: string | null
          psychological_pdf: string | null
          psychological_score: number | null
          screening_observations: string | null
          technical_pdf: string | null
          technical_score: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          availability_notes?: string | null
          city?: string | null
          communicated_at?: string | null
          communication_method?: string | null
          contact_observations?: string | null
          country?: string | null
          currency?: string
          current_contract_type?: string | null
          current_pay?: number | null
          current_pay_type?: string | null
          demand_candidate_id: string
          employment_status?: string | null
          expected_joining_date?: string | null
          psychological_pdf?: string | null
          psychological_score?: number | null
          screening_observations?: string | null
          technical_pdf?: string | null
          technical_score?: number | null
          updated_at?: string
        }
        Update: {
          availability_notes?: string | null
          city?: string | null
          communicated_at?: string | null
          communication_method?: string | null
          contact_observations?: string | null
          country?: string | null
          currency?: string
          current_contract_type?: string | null
          current_pay?: number | null
          current_pay_type?: string | null
          demand_candidate_id?: string
          employment_status?: string | null
          expected_joining_date?: string | null
          psychological_pdf?: string | null
          psychological_score?: number | null
          screening_observations?: string | null
          technical_pdf?: string | null
          technical_score?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_dossiers_demand_candidate_id_fkey"
            columns: ["demand_candidate_id"]
            isOneToOne: true
            referencedRelation: "demand_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_financials: {
        Row: {
          amendment_pending: boolean
          candidate_rate: number | null
          client_rate: number | null
          contract_duration_months: number | null
          created_at: string
          currency: string | null
          demand_candidate_id: string
          id: string
          margin: number | null
          notes: string | null
          placement_date: string | null
          tjm_approved_at: string | null
          tjm_approved_by: string | null
          tjm_status: Database["public"]["Enums"]["tjm_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amendment_pending?: boolean
          candidate_rate?: number | null
          client_rate?: number | null
          contract_duration_months?: number | null
          created_at?: string
          currency?: string | null
          demand_candidate_id: string
          id?: string
          margin?: number | null
          notes?: string | null
          placement_date?: string | null
          tjm_approved_at?: string | null
          tjm_approved_by?: string | null
          tjm_status?: Database["public"]["Enums"]["tjm_status"]
          updated_at?: string
        }
        Update: {
          amendment_pending?: boolean
          candidate_rate?: number | null
          client_rate?: number | null
          contract_duration_months?: number | null
          created_at?: string
          currency?: string | null
          demand_candidate_id?: string
          id?: string
          margin?: number | null
          notes?: string | null
          placement_date?: string | null
          tjm_approved_at?: string | null
          tjm_approved_by?: string | null
          tjm_status?: Database["public"]["Enums"]["tjm_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_financials_demand_candidate_id_fkey"
            columns: ["demand_candidate_id"]
            isOneToOne: true
            referencedRelation: "demand_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_interviews: {
        Row: {
          created_at: string
          demand_candidate_id: string
          id: string
          location: string
          meeting_url: string
          mode: string
          notes: string
          starts_at: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          demand_candidate_id: string
          id?: string
          location?: string
          meeting_url?: string
          mode: string
          notes?: string
          starts_at: string
          timezone: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          demand_candidate_id?: string
          id?: string
          location?: string
          meeting_url?: string
          mode?: string
          notes?: string
          starts_at?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_interviews_demand_candidate_id_fkey"
            columns: ["demand_candidate_id"]
            isOneToOne: false
            referencedRelation: "demand_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          created_by: string | null
          id: string
          industry: string | null
          name: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          industry?: string | null
          name: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          industry?: string | null
          name?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      compensation_audit: {
        Row: {
          action: string
          actor_id: string
          actor_role: Database["public"]["Enums"]["app_role"]
          comment: string | null
          created_at: string
          currency: string
          cv_id: string
          demand_candidate_id: string
          demand_id: string
          frequency: string | null
          from_status: Database["public"]["Enums"]["compensation_status"] | null
          id: number
          new_amount: number | null
          new_contract_type: Database["public"]["Enums"]["contract_type"] | null
          old_amount: number | null
          old_contract_type: Database["public"]["Enums"]["contract_type"] | null
          proposal_id: string
          to_status: Database["public"]["Enums"]["compensation_status"]
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          actor_role: Database["public"]["Enums"]["app_role"]
          comment?: string | null
          created_at?: string
          currency: string
          cv_id: string
          demand_candidate_id: string
          demand_id: string
          frequency?: string | null
          from_status?:
            | Database["public"]["Enums"]["compensation_status"]
            | null
          id?: never
          new_amount?: number | null
          new_contract_type?:
            | Database["public"]["Enums"]["contract_type"]
            | null
          old_amount?: number | null
          old_contract_type?:
            | Database["public"]["Enums"]["contract_type"]
            | null
          proposal_id: string
          to_status: Database["public"]["Enums"]["compensation_status"]
        }
        Update: {
          action?: string
          actor_id?: string
          actor_role?: Database["public"]["Enums"]["app_role"]
          comment?: string | null
          created_at?: string
          currency?: string
          cv_id?: string
          demand_candidate_id?: string
          demand_id?: string
          frequency?: string | null
          from_status?:
            | Database["public"]["Enums"]["compensation_status"]
            | null
          id?: never
          new_amount?: number | null
          new_contract_type?:
            | Database["public"]["Enums"]["contract_type"]
            | null
          old_amount?: number | null
          old_contract_type?:
            | Database["public"]["Enums"]["contract_type"]
            | null
          proposal_id?: string
          to_status?: Database["public"]["Enums"]["compensation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "compensation_audit_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "compensation_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      compensation_proposals: {
        Row: {
          created_at: string
          currency: string
          demand_candidate_id: string
          final_amount: number | null
          final_at: string | null
          final_by: string | null
          final_contract_type:
            | Database["public"]["Enums"]["contract_type"]
            | null
          id: string
          last_return_reason: string | null
          manager_amount: number | null
          manager_at: string | null
          manager_by: string | null
          manager_comment: string | null
          manager_contract_type:
            | Database["public"]["Enums"]["contract_type"]
            | null
          operations_comment: string | null
          original_amount: number | null
          original_contract_type:
            | Database["public"]["Enums"]["contract_type"]
            | null
          original_submitted_at: string | null
          original_submitted_by: string | null
          proposed_amount: number | null
          proposed_at: string | null
          proposed_by: string | null
          proposed_contract_type:
            | Database["public"]["Enums"]["contract_type"]
            | null
          status: Database["public"]["Enums"]["compensation_status"]
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          demand_candidate_id: string
          final_amount?: number | null
          final_at?: string | null
          final_by?: string | null
          final_contract_type?:
            | Database["public"]["Enums"]["contract_type"]
            | null
          id?: string
          last_return_reason?: string | null
          manager_amount?: number | null
          manager_at?: string | null
          manager_by?: string | null
          manager_comment?: string | null
          manager_contract_type?:
            | Database["public"]["Enums"]["contract_type"]
            | null
          operations_comment?: string | null
          original_amount?: number | null
          original_contract_type?:
            | Database["public"]["Enums"]["contract_type"]
            | null
          original_submitted_at?: string | null
          original_submitted_by?: string | null
          proposed_amount?: number | null
          proposed_at?: string | null
          proposed_by?: string | null
          proposed_contract_type?:
            | Database["public"]["Enums"]["contract_type"]
            | null
          status?: Database["public"]["Enums"]["compensation_status"]
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          currency?: string
          demand_candidate_id?: string
          final_amount?: number | null
          final_at?: string | null
          final_by?: string | null
          final_contract_type?:
            | Database["public"]["Enums"]["contract_type"]
            | null
          id?: string
          last_return_reason?: string | null
          manager_amount?: number | null
          manager_at?: string | null
          manager_by?: string | null
          manager_comment?: string | null
          manager_contract_type?:
            | Database["public"]["Enums"]["contract_type"]
            | null
          operations_comment?: string | null
          original_amount?: number | null
          original_contract_type?:
            | Database["public"]["Enums"]["contract_type"]
            | null
          original_submitted_at?: string | null
          original_submitted_by?: string | null
          proposed_amount?: number | null
          proposed_at?: string | null
          proposed_by?: string | null
          proposed_contract_type?:
            | Database["public"]["Enums"]["contract_type"]
            | null
          status?: Database["public"]["Enums"]["compensation_status"]
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "compensation_proposals_demand_candidate_id_fkey"
            columns: ["demand_candidate_id"]
            isOneToOne: true
            referencedRelation: "demand_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      demand_candidates: {
        Row: {
          created_at: string
          cv_id: string
          decided_at: string | null
          decided_by: string | null
          decision_notes: string | null
          demand_id: string
          final_decision: Database["public"]["Enums"]["final_decision"]
          id: string
          legacy_placement: boolean
          notes: string | null
          qualification_notes: string | null
          qualification_status: Database["public"]["Enums"]["qualification_status"]
          qualified_at: string | null
          qualified_by: string | null
          requires_compensation: boolean
          stage: Database["public"]["Enums"]["candidate_stage"]
          submitted_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cv_id: string
          decided_at?: string | null
          decided_by?: string | null
          decision_notes?: string | null
          demand_id: string
          final_decision?: Database["public"]["Enums"]["final_decision"]
          id?: string
          legacy_placement?: boolean
          notes?: string | null
          qualification_notes?: string | null
          qualification_status?: Database["public"]["Enums"]["qualification_status"]
          qualified_at?: string | null
          qualified_by?: string | null
          requires_compensation?: boolean
          stage?: Database["public"]["Enums"]["candidate_stage"]
          submitted_by?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          cv_id?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_notes?: string | null
          demand_id?: string
          final_decision?: Database["public"]["Enums"]["final_decision"]
          id?: string
          legacy_placement?: boolean
          notes?: string | null
          qualification_notes?: string | null
          qualification_status?: Database["public"]["Enums"]["qualification_status"]
          qualified_at?: string | null
          qualified_by?: string | null
          requires_compensation?: boolean
          stage?: Database["public"]["Enums"]["candidate_stage"]
          submitted_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "demand_candidates_cv_id_fkey"
            columns: ["cv_id"]
            isOneToOne: false
            referencedRelation: "talent_hub_cvs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demand_candidates_demand_id_fkey"
            columns: ["demand_id"]
            isOneToOne: false
            referencedRelation: "demands"
            referencedColumns: ["id"]
          },
        ]
      }
      demands: {
        Row: {
          assigned_to: string | null
          budget_max: number | null
          budget_min: number | null
          client_id: string
          commercial_outcome: Database["public"]["Enums"]["commercial_outcome"]
          created_at: string
          created_by: string | null
          description: string | null
          engagement: Database["public"]["Enums"]["engagement_type"]
          id: string
          is_rfo: boolean
          job_spec_name: string | null
          job_spec_path: string | null
          lifecycle: Database["public"]["Enums"]["demand_lifecycle"]
          location: string | null
          lost_reason: string | null
          positions_count: number
          priority: number | null
          required_skills: string[] | null
          rfo_deadline: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["demand_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          budget_max?: number | null
          budget_min?: number | null
          client_id: string
          commercial_outcome?: Database["public"]["Enums"]["commercial_outcome"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          engagement?: Database["public"]["Enums"]["engagement_type"]
          id?: string
          is_rfo?: boolean
          job_spec_name?: string | null
          job_spec_path?: string | null
          lifecycle?: Database["public"]["Enums"]["demand_lifecycle"]
          location?: string | null
          lost_reason?: string | null
          positions_count?: number
          priority?: number | null
          required_skills?: string[] | null
          rfo_deadline?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["demand_status"]
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          budget_max?: number | null
          budget_min?: number | null
          client_id?: string
          commercial_outcome?: Database["public"]["Enums"]["commercial_outcome"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          engagement?: Database["public"]["Enums"]["engagement_type"]
          id?: string
          is_rfo?: boolean
          job_spec_name?: string | null
          job_spec_path?: string | null
          lifecycle?: Database["public"]["Enums"]["demand_lifecycle"]
          location?: string | null
          lost_reason?: string | null
          positions_count?: number
          priority?: number | null
          required_skills?: string[] | null
          rfo_deadline?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["demand_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "demands_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      generated_cvs: {
        Row: {
          anonymized: boolean
          created_at: string
          cv_id: string
          display_name: string
          format: string
          generated_by: string | null
          id: string
          role_title: string | null
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          anonymized?: boolean
          created_at?: string
          cv_id: string
          display_name: string
          format: string
          generated_by?: string | null
          id?: string
          role_title?: string | null
          storage_path: string
        }
        Update: {
          anonymized?: boolean
          created_at?: string
          cv_id?: string
          display_name?: string
          format?: string
          generated_by?: string | null
          id?: string
          role_title?: string | null
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "generated_cvs_cv_id_fkey"
            columns: ["cv_id"]
            isOneToOne: false
            referencedRelation: "talent_hub_cvs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_applications: {
        Row: {
          added_to_hub_at: string | null
          added_to_hub_by: string | null
          certifications: string | null
          created_at: string
          cv_path: string
          education_level: string
          email: string
          full_name: string
          id: string
          job_id: string
          linkedin_url: string | null
          message: string | null
          phone: string
          status: string
          talent_hub_cv_id: string | null
          years_experience: number
        }
        ComputedFields: never
        Insert: {
          added_to_hub_at?: string | null
          added_to_hub_by?: string | null
          certifications?: string | null
          created_at?: string
          cv_path: string
          education_level: string
          email: string
          full_name: string
          id?: string
          job_id: string
          linkedin_url?: string | null
          message?: string | null
          phone: string
          status?: string
          talent_hub_cv_id?: string | null
          years_experience: number
        }
        Update: {
          added_to_hub_at?: string | null
          added_to_hub_by?: string | null
          certifications?: string | null
          created_at?: string
          cv_path?: string
          education_level?: string
          email?: string
          full_name?: string
          id?: string
          job_id?: string
          linkedin_url?: string | null
          message?: string | null
          phone?: string
          status?: string
          talent_hub_cv_id?: string | null
          years_experience?: number
        }
        Relationships: [
          {
            foreignKeyName: "job_applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "job_openings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_applications_talent_hub_cv_id_fkey"
            columns: ["talent_hub_cv_id"]
            isOneToOne: false
            referencedRelation: "talent_hub_cvs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_openings: {
        Row: {
          contract_type: string | null
          created_at: string
          created_by: string | null
          department: string | null
          description: string | null
          education_level: string | null
          id: string
          languages: string | null
          location: string | null
          min_years_experience: number | null
          requirements: string | null
          responsibilities: string | null
          salary_range: string | null
          skills: string[]
          status: string
          title: string
          updated_at: string
          work_mode: string | null
        }
        ComputedFields: never
        Insert: {
          contract_type?: string | null
          created_at?: string
          created_by?: string | null
          department?: string | null
          description?: string | null
          education_level?: string | null
          id?: string
          languages?: string | null
          location?: string | null
          min_years_experience?: number | null
          requirements?: string | null
          responsibilities?: string | null
          salary_range?: string | null
          skills?: string[]
          status?: string
          title: string
          updated_at?: string
          work_mode?: string | null
        }
        Update: {
          contract_type?: string | null
          created_at?: string
          created_by?: string | null
          department?: string | null
          description?: string | null
          education_level?: string | null
          id?: string
          languages?: string | null
          location?: string | null
          min_years_experience?: number | null
          requirements?: string | null
          responsibilities?: string | null
          salary_range?: string | null
          skills?: string[]
          status?: string
          title?: string
          updated_at?: string
          work_mode?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          demand_candidate_id: string | null
          demand_id: string | null
          id: string
          link: string | null
          message: string | null
          read: boolean
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          demand_candidate_id?: string | null
          demand_id?: string | null
          id?: string
          link?: string | null
          message?: string | null
          read?: boolean
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        Update: {
          created_at?: string
          demand_candidate_id?: string | null
          demand_id?: string | null
          id?: string
          link?: string | null
          message?: string | null
          read?: boolean
          title?: string
          type?: Database["public"]["Enums"]["notification_type"]
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          seniority: Database["public"]["Enums"]["seniority_level"] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          seniority?: Database["public"]["Enums"]["seniority_level"] | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          seniority?: Database["public"]["Enums"]["seniority_level"] | null
          updated_at?: string
        }
        Relationships: []
      }
      role_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          target_user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          target_user_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          target_user_id?: string
        }
        Relationships: []
      }
      talent_hub_cvs: {
        Row: {
          availability:
            | Database["public"]["Enums"]["availability_status"]
            | null
          created_at: string
          created_by: string | null
          cv_url: string | null
          daily_rate: number | null
          email: string | null
          engagement_preference:
            | Database["public"]["Enums"]["engagement_type"]
            | null
          full_name: string
          headline: string | null
          id: string
          linkedin_url: string | null
          location: string | null
          phone: string | null
          preferred_contract_type:
            | Database["public"]["Enums"]["contract_type"]
            | null
          remote_ok: boolean | null
          salary_expectation: number | null
          seniority: Database["public"]["Enums"]["seniority_level"] | null
          skills: string[] | null
          summary: string | null
          tags: string[] | null
          updated_at: string
          years_experience: number | null
        }
        ComputedFields: never
        Insert: {
          availability?:
            | Database["public"]["Enums"]["availability_status"]
            | null
          created_at?: string
          created_by?: string | null
          cv_url?: string | null
          daily_rate?: number | null
          email?: string | null
          engagement_preference?:
            | Database["public"]["Enums"]["engagement_type"]
            | null
          full_name: string
          headline?: string | null
          id?: string
          linkedin_url?: string | null
          location?: string | null
          phone?: string | null
          preferred_contract_type?:
            | Database["public"]["Enums"]["contract_type"]
            | null
          remote_ok?: boolean | null
          salary_expectation?: number | null
          seniority?: Database["public"]["Enums"]["seniority_level"] | null
          skills?: string[] | null
          summary?: string | null
          tags?: string[] | null
          updated_at?: string
          years_experience?: number | null
        }
        Update: {
          availability?:
            | Database["public"]["Enums"]["availability_status"]
            | null
          created_at?: string
          created_by?: string | null
          cv_url?: string | null
          daily_rate?: number | null
          email?: string | null
          engagement_preference?:
            | Database["public"]["Enums"]["engagement_type"]
            | null
          full_name?: string
          headline?: string | null
          id?: string
          linkedin_url?: string | null
          location?: string | null
          phone?: string | null
          preferred_contract_type?:
            | Database["public"]["Enums"]["contract_type"]
            | null
          remote_ok?: boolean | null
          salary_expectation?: number | null
          seniority?: Database["public"]["Enums"]["seniority_level"] | null
          skills?: string[] | null
          summary?: string | null
          tags?: string[] | null
          updated_at?: string
          years_experience?: number | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_roles_backup_rbac: {
        Row: {
          backed_up_at: string
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          backed_up_at?: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_access_candidate_chat: {
        Args: { _dc: string; _room: string }
        Returns: boolean
      }
      candidate_chat_topic_allowed: {
        Args: { _topic: string }
        Returns: boolean
      }
      candidate_chat_unread: {
        Args: { _dc: string }
        Returns: {
          room: string
          unread: number
        }[]
      }
      compensation_action: {
        Args: {
          _action: string
          _amount?: number
          _comment?: string
          _contract_type?: Database["public"]["Enums"]["contract_type"]
          _currency?: string
          _demand_candidate_id: string
          _expected_version?: number
        }
        Returns: {
          created_at: string
          currency: string
          demand_candidate_id: string
          final_amount: number | null
          final_at: string | null
          final_by: string | null
          final_contract_type:
            | Database["public"]["Enums"]["contract_type"]
            | null
          id: string
          last_return_reason: string | null
          manager_amount: number | null
          manager_at: string | null
          manager_by: string | null
          manager_comment: string | null
          manager_contract_type:
            | Database["public"]["Enums"]["contract_type"]
            | null
          operations_comment: string | null
          original_amount: number | null
          original_contract_type:
            | Database["public"]["Enums"]["contract_type"]
            | null
          original_submitted_at: string | null
          original_submitted_by: string | null
          proposed_amount: number | null
          proposed_at: string | null
          proposed_by: string | null
          proposed_contract_type:
            | Database["public"]["Enums"]["contract_type"]
            | null
          status: Database["public"]["Enums"]["compensation_status"]
          updated_at: string
          version: number
        }[]
        SetofOptions: {
          from: "*"
          to: "compensation_proposals"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      compensation_frequency: {
        Args: { _t: Database["public"]["Enums"]["contract_type"] }
        Returns: string
      }
      compensation_gate_error: { Args: { _dc: string }; Returns: string }
      create_candidate_for_demand: {
        Args: { _candidate: Json; _demand_id: string }
        Returns: string
      }
      has_any_role: {
        Args: {
          _roles: Database["public"]["Enums"]["app_role"][]
          _user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      list_team_members: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          id: string
        }[]
      }
      mark_candidate_chat_read: {
        Args: { _dc: string; _room: string; _through: string }
        Returns: undefined
      }
      promote_job_application_to_hub: {
        Args: { _application_id: string; _cv_url: string }
        Returns: string
      }
    }
    Enums: {
      app_role:
        | "sourcing_team"
        | "division_manager"
        | "division_director"
        | "ceo"
        | "admin"
        | "sourceur"
        | "hrbp"
        | "operations"
      availability_status: "available" | "available_soon" | "unavailable"
      candidate_stage:
        | "identified"
        | "contacted"
        | "screened"
        | "submitted"
        | "client_interview"
        | "offer"
        | "placed"
        | "rejected"
        | "withdrawn"
      commercial_outcome: "pending" | "won" | "lost"
      compensation_status:
        | "draft"
        | "pending_manager_review"
        | "returned_to_sourceur"
        | "reviewed_by_manager"
        | "pending_operations_review"
        | "returned_to_manager"
        | "approved"
        | "rejected"
      contract_type: "cdi" | "cdd" | "freelance"
      demand_lifecycle:
        | "open"
        | "in_progress"
        | "on_hold"
        | "filled"
        | "cancelled"
      demand_status:
        | "open"
        | "sourcing"
        | "submitted"
        | "interview"
        | "offer"
        | "placed"
        | "closed"
        | "lost"
      engagement_type: "freelance" | "permanent"
      final_decision: "pending" | "approved" | "rejected"
      notification_type:
        | "demand_assigned"
        | "pipeline_changed"
        | "candidate_added"
      qualification_status: "pending" | "qualified" | "rejected"
      seniority_level: "junior" | "mid" | "senior" | "lead" | "principal"
      tjm_status: "draft" | "approved"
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
      app_role: [
        "sourcing_team",
        "division_manager",
        "division_director",
        "ceo",
        "admin",
        "sourceur",
        "hrbp",
        "operations",
      ],
      availability_status: ["available", "available_soon", "unavailable"],
      candidate_stage: [
        "identified",
        "contacted",
        "screened",
        "submitted",
        "client_interview",
        "offer",
        "placed",
        "rejected",
        "withdrawn",
      ],
      commercial_outcome: ["pending", "won", "lost"],
      compensation_status: [
        "draft",
        "pending_manager_review",
        "returned_to_sourceur",
        "reviewed_by_manager",
        "pending_operations_review",
        "returned_to_manager",
        "approved",
        "rejected",
      ],
      contract_type: ["cdi", "cdd", "freelance"],
      demand_lifecycle: [
        "open",
        "in_progress",
        "on_hold",
        "filled",
        "cancelled",
      ],
      demand_status: [
        "open",
        "sourcing",
        "submitted",
        "interview",
        "offer",
        "placed",
        "closed",
        "lost",
      ],
      engagement_type: ["freelance", "permanent"],
      final_decision: ["pending", "approved", "rejected"],
      notification_type: [
        "demand_assigned",
        "pipeline_changed",
        "candidate_added",
      ],
      qualification_status: ["pending", "qualified", "rejected"],
      seniority_level: ["junior", "mid", "senior", "lead", "principal"],
      tjm_status: ["draft", "approved"],
    },
  },
} as const
