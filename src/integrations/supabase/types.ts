export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17";
  };
  public: {
    Tables: {
      activity_log: {
        Row: {
          action: string;
          assessment_id: string | null;
          created_at: string;
          detail: string;
          id: string;
          owner_id: string;
        };
        Insert: {
          action: string;
          assessment_id?: string | null;
          created_at?: string;
          detail?: string;
          id?: string;
          owner_id?: string;
        };
        Update: {
          action?: string;
          assessment_id?: string | null;
          created_at?: string;
          detail?: string;
          id?: string;
          owner_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activity_log_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_settings: {
        Row: {
          api_key: string | null;
          base_url: string | null;
          model: string | null;
          owner_id: string;
          provider: string;
          updated_at: string;
        };
        Insert: {
          api_key?: string | null;
          base_url?: string | null;
          model?: string | null;
          owner_id: string;
          provider?: string;
          updated_at?: string;
        };
        Update: {
          api_key?: string | null;
          base_url?: string | null;
          model?: string | null;
          owner_id?: string;
          provider?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      api_keys: {
        Row: {
          allowed_origin: string;
          created_at: string;
          embed_token: string | null;
          id: string;
          key_hash: string | null;
          kind: string;
          last_used_at: string | null;
          name: string;
          owner_id: string;
          prefix: string;
          revoked: boolean;
        };
        Insert: {
          allowed_origin?: string;
          created_at?: string;
          embed_token?: string | null;
          id?: string;
          key_hash?: string | null;
          kind?: string;
          last_used_at?: string | null;
          name?: string;
          owner_id?: string;
          prefix: string;
          revoked?: boolean;
        };
        Update: {
          allowed_origin?: string;
          created_at?: string;
          embed_token?: string | null;
          id?: string;
          key_hash?: string | null;
          kind?: string;
          last_used_at?: string | null;
          name?: string;
          owner_id?: string;
          prefix?: string;
          revoked?: boolean;
        };
        Relationships: [];
      };
      assessment_answers: {
        Row: {
          answer: string;
          assessment_id: string;
          id: string;
          notes: string;
          owner_id: string;
          question_id: string;
          updated_at: string;
        };
        Insert: {
          answer?: string;
          assessment_id: string;
          id?: string;
          notes?: string;
          owner_id?: string;
          question_id: string;
          updated_at?: string;
        };
        Update: {
          answer?: string;
          assessment_id?: string;
          id?: string;
          notes?: string;
          owner_id?: string;
          question_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assessment_answers_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
        ];
      };
      assessment_controls: {
        Row: {
          assessment_id: string;
          conclusion: string;
          control_id: string;
          id: string;
          mitigation: string;
          observation: string;
          owner_id: string;
          risk: string;
          updated_at: string;
        };
        Insert: {
          assessment_id: string;
          conclusion?: string;
          control_id: string;
          id?: string;
          mitigation?: string;
          observation?: string;
          owner_id?: string;
          risk?: string;
          updated_at?: string;
        };
        Update: {
          assessment_id?: string;
          conclusion?: string;
          control_id?: string;
          id?: string;
          mitigation?: string;
          observation?: string;
          owner_id?: string;
          risk?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assessment_controls_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
        ];
      };
      assessment_findings: {
        Row: {
          affected_data: string;
          affected_individuals: string;
          assessment_id: string;
          category: string;
          confidence_score: number;
          control_effectiveness: number;
          created_at: string;
          description: string;
          evidence: string;
          evidence_source: string;
          evidence_status: string;
          evidence_timestamp: string;
          existing_controls: string;
          id: string;
          impact: number;
          likelihood: number;
          open: boolean;
          owner_id: string;
          realistic_harm: string;
          recommendation: string;
          reference: string;
          residual_impact: number;
          residual_likelihood: number;
          reviewer_note: string;
          reviewer_status: string;
          threat: string;
          title: string;
          updated_at: string;
          vulnerability: string;
        };
        Insert: {
          affected_data?: string;
          affected_individuals?: string;
          assessment_id: string;
          category?: string;
          confidence_score?: number;
          control_effectiveness?: number;
          created_at?: string;
          description?: string;
          evidence?: string;
          evidence_source?: string;
          evidence_status?: string;
          evidence_timestamp?: string;
          existing_controls?: string;
          id?: string;
          impact?: number;
          likelihood?: number;
          open?: boolean;
          owner_id?: string;
          realistic_harm?: string;
          recommendation?: string;
          reference?: string;
          residual_impact?: number;
          residual_likelihood?: number;
          reviewer_note?: string;
          reviewer_status?: string;
          threat?: string;
          title: string;
          updated_at?: string;
          vulnerability?: string;
        };
        Update: {
          affected_data?: string;
          affected_individuals?: string;
          assessment_id?: string;
          category?: string;
          confidence_score?: number;
          control_effectiveness?: number;
          created_at?: string;
          description?: string;
          evidence?: string;
          evidence_source?: string;
          evidence_status?: string;
          evidence_timestamp?: string;
          existing_controls?: string;
          id?: string;
          impact?: number;
          likelihood?: number;
          open?: boolean;
          owner_id?: string;
          realistic_harm?: string;
          recommendation?: string;
          reference?: string;
          residual_impact?: number;
          residual_likelihood?: number;
          reviewer_note?: string;
          reviewer_status?: string;
          threat?: string;
          title?: string;
          updated_at?: string;
          vulnerability?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assessment_findings_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
        ];
      };
      assessment_risks: {
        Row: {
          assessment_id: string;
          created_at: string;
          description: string;
          id: string;
          likelihood: number;
          mitigation: string;
          owner_id: string;
          residual_likelihood: number;
          residual_severity: number;
          severity: number;
          title: string;
          updated_at: string;
        };
        Insert: {
          assessment_id: string;
          created_at?: string;
          description?: string;
          id?: string;
          likelihood?: number;
          mitigation?: string;
          owner_id?: string;
          residual_likelihood?: number;
          residual_severity?: number;
          severity?: number;
          title: string;
          updated_at?: string;
        };
        Update: {
          assessment_id?: string;
          created_at?: string;
          description?: string;
          id?: string;
          likelihood?: number;
          mitigation?: string;
          owner_id?: string;
          residual_likelihood?: number;
          residual_severity?: number;
          severity?: number;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assessment_risks_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
        ];
      };
      assessments: {
        Row: {
          approved_at: string | null;
          approved_by: string | null;
          automated: boolean;
          created_at: string;
          data_categories: string[];
          data_subjects: string;
          deleted_at: string | null;
          description: string;
          id: string;
          jira_issue_key: string;
          legal_basis: string;
          owner_id: string;
          purpose: string;
          reference: string;
          regulations?: string[] | null;
          risk_score: number;
          status: string;
          team: string;
          title: string;
          updated_at: string;
        };
        Insert: {
          approved_at?: string | null;
          approved_by?: string | null;
          automated?: boolean;
          created_at?: string;
          data_categories?: string[];
          data_subjects?: string;
          deleted_at?: string | null;
          description?: string;
          id?: string;
          jira_issue_key?: string;
          legal_basis?: string;
          owner_id?: string;
          purpose?: string;
          reference: string;
          regulations?: string[] | null;
          risk_score?: number;
          status?: string;
          team?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          approved_at?: string | null;
          approved_by?: string | null;
          automated?: boolean;
          created_at?: string;
          data_categories?: string[];
          data_subjects?: string;
          deleted_at?: string | null;
          description?: string;
          id?: string;
          jira_issue_key?: string;
          legal_basis?: string;
          owner_id?: string;
          purpose?: string;
          reference?: string;
          regulations?: string[] | null;
          risk_score?: number;
          status?: string;
          team?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      assessment_versions: {
        Row: {
          assessment_id: string;
          created_at: string;
          id: string;
          label: string | null;
          note: string | null;
          owner_id: string;
          snapshot: Json;
          version_number: string;
        };
        Insert: {
          assessment_id: string;
          created_at?: string;
          id?: string;
          label?: string | null;
          note?: string | null;
          owner_id?: string;
          snapshot: Json;
          version_number: string;
        };
        Update: {
          assessment_id?: string;
          created_at?: string;
          id?: string;
          label?: string | null;
          note?: string | null;
          owner_id?: string;
          snapshot?: Json;
          version_number?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assessment_versions_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
        ];
      };
      assessment_vendors: {
        Row: {
          assessment_id: string;
          category: string;
          cookies: Json;
          country: string | null;
          created_at: string;
          domain: string;
          id: string;
          loaded_pre_consent: boolean;
          name: string;
          notes: string | null;
          owner_id: string;
          us_transfer_risk: boolean;
        };
        Insert: {
          assessment_id: string;
          category: string;
          cookies?: Json;
          country?: string | null;
          created_at?: string;
          domain: string;
          id?: string;
          loaded_pre_consent?: boolean;
          name: string;
          notes?: string | null;
          owner_id?: string;
          us_transfer_risk?: boolean;
        };
        Update: {
          assessment_id?: string;
          category?: string;
          cookies?: Json;
          country?: string | null;
          created_at?: string;
          domain?: string;
          id?: string;
          loaded_pre_consent?: boolean;
          name?: string;
          notes?: string | null;
          owner_id?: string;
          us_transfer_risk?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "assessment_vendors_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
        ];
      };
      assessment_compliance: {
        Row: {
          assessment_id: string;
          evidence: string | null;
          id: string;
          notes: string | null;
          owner_id: string;
          regulation: string;
          requirement_key: string;
          status: string | null;
          updated_at: string;
        };
        Insert: {
          assessment_id: string;
          evidence?: string | null;
          id?: string;
          notes?: string | null;
          owner_id?: string;
          regulation: string;
          requirement_key: string;
          status?: string | null;
          updated_at?: string;
        };
        Update: {
          assessment_id?: string;
          evidence?: string | null;
          id?: string;
          notes?: string | null;
          owner_id?: string;
          regulation?: string;
          requirement_key?: string;
          status?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assessment_compliance_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
        ];
      };
      assessment_comments: {
        Row: {
          assessment_id: string;
          author_name: string;
          body: string;
          created_at: string;
          id: string;
          owner_id: string;
          resolved: boolean;
          target_id: string | null;
          target_type: string | null;
        };
        Insert: {
          assessment_id: string;
          author_name: string;
          body: string;
          created_at?: string;
          id?: string;
          owner_id?: string;
          resolved?: boolean;
          target_id?: string | null;
          target_type?: string | null;
        };
        Update: {
          assessment_id?: string;
          author_name?: string;
          body?: string;
          created_at?: string;
          id?: string;
          owner_id?: string;
          resolved?: boolean;
          target_id?: string | null;
          target_type?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "assessment_comments_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
        ];
      };
      assessment_signoffs: {
        Row: {
          assessment_id: string;
          comments: string | null;
          content_hash: string;
          created_at: string;
          id: string;
          owner_id: string;
          signed_at: string | null;
          signer_email: string | null;
          signer_name: string | null;
          stage: string;
          status: string;
        };
        Insert: {
          assessment_id: string;
          comments?: string | null;
          content_hash: string;
          created_at?: string;
          id?: string;
          owner_id?: string;
          signed_at?: string | null;
          signer_email?: string | null;
          signer_name?: string | null;
          stage: string;
          status: string;
        };
        Update: {
          assessment_id?: string;
          comments?: string | null;
          content_hash?: string;
          created_at?: string;
          id?: string;
          owner_id?: string;
          signed_at?: string | null;
          signer_email?: string | null;
          signer_name?: string | null;
          stage?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assessment_signoffs_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
        ];
      };
      questionnaire_templates: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          is_default: boolean;
          owner_id: string | null;
          questions: Json;
          title: string;
        };
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          is_default?: boolean;
          owner_id?: string | null;
          questions: Json;
          title: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          is_default?: boolean;
          owner_id?: string | null;
          questions?: Json;
          title?: string;
        };
        Relationships: [];
      };
      documents: {
        Row: {
          assessment_id: string | null;
          created_at: string;
          file_name: string;
          id: string;
          mime_type: string;
          owner_id: string;
          size_bytes: number;
          source_url: string | null;
          storage_path: string | null;
        };
        Insert: {
          assessment_id?: string | null;
          created_at?: string;
          file_name: string;
          id?: string;
          mime_type?: string;
          owner_id?: string;
          size_bytes?: number;
          source_url?: string | null;
          storage_path?: string | null;
        };
        Update: {
          assessment_id?: string | null;
          created_at?: string;
          file_name?: string;
          id?: string;
          mime_type?: string;
          owner_id?: string;
          size_bytes?: number;
          source_url?: string | null;
          storage_path?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "documents_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
        ];
      };
      dpia_audit_log: {
        Row: {
          action: string;
          assessment_id: string | null;
          created_at: string;
          detail: string;
          entity: string;
          entity_id: string;
          id: string;
          owner_id: string;
        };
        Insert: {
          action: string;
          assessment_id?: string | null;
          created_at?: string;
          detail?: string;
          entity?: string;
          entity_id?: string;
          id?: string;
          owner_id?: string;
        };
        Update: {
          action?: string;
          assessment_id?: string | null;
          created_at?: string;
          detail?: string;
          entity?: string;
          entity_id?: string;
          id?: string;
          owner_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "dpia_audit_log_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
        ];
      };
      finding_comments: {
        Row: {
          assessment_id: string | null;
          body: string;
          created_at: string;
          finding_id: string;
          id: string;
          owner_id: string;
        };
        Insert: {
          assessment_id?: string | null;
          body?: string;
          created_at?: string;
          finding_id: string;
          id?: string;
          owner_id?: string;
        };
        Update: {
          assessment_id?: string | null;
          body?: string;
          created_at?: string;
          finding_id?: string;
          id?: string;
          owner_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "finding_comments_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "finding_comments_finding_id_fkey";
            columns: ["finding_id"];
            isOneToOne: false;
            referencedRelation: "assessment_findings";
            referencedColumns: ["id"];
          },
        ];
      };
      finding_evidence: {
        Row: {
          assessment_id: string | null;
          captured_at: string;
          created_at: string;
          detail: string;
          document_id: string | null;
          finding_id: string;
          id: string;
          kind: string;
          label: string;
          owner_id: string;
          review_status: string;
          source: string;
          version: number;
        };
        Insert: {
          assessment_id?: string | null;
          captured_at?: string;
          created_at?: string;
          detail?: string;
          document_id?: string | null;
          finding_id: string;
          id?: string;
          kind?: string;
          label?: string;
          owner_id?: string;
          review_status?: string;
          source?: string;
          version?: number;
        };
        Update: {
          assessment_id?: string | null;
          captured_at?: string;
          created_at?: string;
          detail?: string;
          document_id?: string | null;
          finding_id?: string;
          id?: string;
          kind?: string;
          label?: string;
          owner_id?: string;
          review_status?: string;
          source?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "finding_evidence_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "finding_evidence_document_id_fkey";
            columns: ["document_id"];
            isOneToOne: false;
            referencedRelation: "documents";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "finding_evidence_finding_id_fkey";
            columns: ["finding_id"];
            isOneToOne: false;
            referencedRelation: "assessment_findings";
            referencedColumns: ["id"];
          },
        ];
      };
      integration_deliveries: {
        Row: {
          assessment_id: string | null;
          created_at: string;
          error: string;
          event: string;
          id: string;
          integration_id: string | null;
          owner_id: string;
          payload: Json;
          provider: string;
          response_body: string;
          response_status: number | null;
          rule_id: string | null;
        };
        Insert: {
          assessment_id?: string | null;
          created_at?: string;
          error?: string;
          event: string;
          id?: string;
          integration_id?: string | null;
          owner_id?: string;
          payload?: Json;
          provider?: string;
          response_body?: string;
          response_status?: number | null;
          rule_id?: string | null;
        };
        Update: {
          assessment_id?: string | null;
          created_at?: string;
          error?: string;
          event?: string;
          id?: string;
          integration_id?: string | null;
          owner_id?: string;
          payload?: Json;
          provider?: string;
          response_body?: string;
          response_status?: number | null;
          rule_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "integration_deliveries_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "integration_deliveries_integration_id_fkey";
            columns: ["integration_id"];
            isOneToOne: false;
            referencedRelation: "integrations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "integration_deliveries_rule_id_fkey";
            columns: ["rule_id"];
            isOneToOne: false;
            referencedRelation: "workflow_rules";
            referencedColumns: ["id"];
          },
        ];
      };
      integrations: {
        Row: {
          config: Json;
          connected: boolean;
          endpoint: string;
          id: string;
          owner_id: string;
          provider: string;
          updated_at: string;
        };
        Insert: {
          config?: Json;
          connected?: boolean;
          endpoint?: string;
          id?: string;
          owner_id?: string;
          provider: string;
          updated_at?: string;
        };
        Update: {
          config?: Json;
          connected?: boolean;
          endpoint?: string;
          id?: string;
          owner_id?: string;
          provider?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      monitor_snapshots: {
        Row: {
          assessment_id: string;
          changes: Json;
          consent: string[];
          cookies: string[];
          created_at: string;
          hosts: string[];
          id: string;
          monitor_id: string;
          owner_id: string;
          pages: Json;
          policy_hashes: Json;
          services: string[];
        };
        Insert: {
          assessment_id: string;
          changes?: Json;
          consent?: string[];
          cookies?: string[];
          created_at?: string;
          hosts?: string[];
          id?: string;
          monitor_id: string;
          owner_id: string;
          pages?: Json;
          policy_hashes?: Json;
          services?: string[];
        };
        Update: {
          assessment_id?: string;
          changes?: Json;
          consent?: string[];
          cookies?: string[];
          created_at?: string;
          hosts?: string[];
          id?: string;
          monitor_id?: string;
          owner_id?: string;
          pages?: Json;
          policy_hashes?: Json;
          services?: string[];
        };
        Relationships: [
          {
            foreignKeyName: "monitor_snapshots_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "monitor_snapshots_monitor_id_fkey";
            columns: ["monitor_id"];
            isOneToOne: false;
            referencedRelation: "monitors";
            referencedColumns: ["id"];
          },
        ];
      };
      monitors: {
        Row: {
          assessment_id: string;
          changes_pending: boolean;
          created_at: string;
          frequency: string;
          id: string;
          last_checked_at: string | null;
          last_error: string;
          last_status: string;
          lease_until: string | null;
          next_check_at: string | null;
          owner_id: string;
          updated_at: string;
          url: string;
        };
        Insert: {
          assessment_id: string;
          changes_pending?: boolean;
          created_at?: string;
          frequency?: string;
          id?: string;
          last_checked_at?: string | null;
          last_error?: string;
          last_status?: string;
          lease_until?: string | null;
          next_check_at?: string | null;
          owner_id?: string;
          updated_at?: string;
          url: string;
        };
        Update: {
          assessment_id?: string;
          changes_pending?: boolean;
          created_at?: string;
          frequency?: string;
          id?: string;
          last_checked_at?: string | null;
          last_error?: string;
          last_status?: string;
          lease_until?: string | null;
          next_check_at?: string | null;
          owner_id?: string;
          updated_at?: string;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: "monitors_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: true;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          email: string | null;
          full_name: string | null;
          id: string;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id?: string;
        };
        Relationships: [];
      };
      remediations: {
        Row: {
          assessment_id: string;
          assignee: string;
          closure_date: string | null;
          comments: string;
          created_at: string;
          due_date: string | null;
          evidence: string;
          finding_id: string | null;
          id: string;
          owner_id: string;
          priority: string;
          recommendation: string;
          status: string;
          title: string;
          updated_at: string;
          verification: string;
        };
        Insert: {
          assessment_id: string;
          assignee?: string;
          closure_date?: string | null;
          comments?: string;
          created_at?: string;
          due_date?: string | null;
          evidence?: string;
          finding_id?: string | null;
          id?: string;
          owner_id?: string;
          priority?: string;
          recommendation?: string;
          status?: string;
          title: string;
          updated_at?: string;
          verification?: string;
        };
        Update: {
          assessment_id?: string;
          assignee?: string;
          closure_date?: string | null;
          comments?: string;
          created_at?: string;
          due_date?: string | null;
          evidence?: string;
          finding_id?: string | null;
          id?: string;
          owner_id?: string;
          priority?: string;
          recommendation?: string;
          status?: string;
          title?: string;
          updated_at?: string;
          verification?: string;
        };
        Relationships: [
          {
            foreignKeyName: "remediations_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "remediations_finding_id_fkey";
            columns: ["finding_id"];
            isOneToOne: false;
            referencedRelation: "assessment_findings";
            referencedColumns: ["id"];
          },
        ];
      };
      workflow_rules: {
        Row: {
          action: string;
          action_config: Json;
          condition_field: string;
          condition_op: string;
          condition_value: string;
          created_at: string;
          enabled: boolean;
          event: string;
          id: string;
          name: string;
          owner_id: string;
          updated_at: string;
        };
        Insert: {
          action: string;
          action_config?: Json;
          condition_field?: string;
          condition_op?: string;
          condition_value?: string;
          created_at?: string;
          enabled?: boolean;
          event: string;
          id?: string;
          name?: string;
          owner_id?: string;
          updated_at?: string;
        };
        Update: {
          action?: string;
          action_config?: Json;
          condition_field?: string;
          condition_op?: string;
          condition_value?: string;
          created_at?: string;
          enabled?: boolean;
          event?: string;
          id?: string;
          name?: string;
          owner_id?: string;
          updated_at?: string;
        };
        Relationships: [];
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
