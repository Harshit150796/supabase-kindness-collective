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
      account_email_state: {
        Row: {
          donation_watermark: string
          id: number
          live_watermark: string
        }
        ComputedFields: never
        Insert: {
          donation_watermark?: string
          id?: number
          live_watermark?: string
        }
        Update: {
          donation_watermark?: string
          id?: number
          live_watermark?: string
        }
        Relationships: []
      }
      account_emails: {
        Row: {
          attempts: number
          claimed_at: string
          claimed_by: string | null
          id: string
          kind: string
          last_error: string | null
          resend_id: string | null
          sent_at: string | null
          source_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claimed_at?: string
          claimed_by?: string | null
          id?: string
          kind: string
          last_error?: string | null
          resend_id?: string | null
          sent_at?: string | null
          source_id: string
          status?: string
        }
        Update: {
          attempts?: number
          claimed_at?: string
          claimed_by?: string | null
          id?: string
          kind?: string
          last_error?: string | null
          resend_id?: string | null
          sent_at?: string | null
          source_id?: string
          status?: string
        }
        Relationships: []
      }
      admin_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          after: Json | null
          before: Json | null
          created_at: string
          id: string
          record_id: string | null
          table_name: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          id?: string
          record_id?: string | null
          table_name?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          id?: string
          record_id?: string | null
          table_name?: string | null
        }
        Relationships: []
      }
      admin_dispatch_state: {
        Row: {
          donation_watermark: string
          fundraiser_watermark: string
          id: number
          last_run_at: string | null
        }
        ComputedFields: never
        Insert: {
          donation_watermark?: string
          fundraiser_watermark?: string
          id?: number
          last_run_at?: string | null
        }
        Update: {
          donation_watermark?: string
          fundraiser_watermark?: string
          id?: number
          last_run_at?: string | null
        }
        Relationships: []
      }
      admin_email_events: {
        Row: {
          created_at: string
          id: string
          kind: string
          last_error: string | null
          payload: Json | null
          resend_id: string | null
          sent_at: string | null
          source_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          last_error?: string | null
          payload?: Json | null
          resend_id?: string | null
          sent_at?: string | null
          source_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          last_error?: string | null
          payload?: Json | null
          resend_id?: string | null
          sent_at?: string | null
          source_id?: string
        }
        Relationships: []
      }
      admin_notification_reads: {
        Row: {
          notification_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          notification_id: string
          read_at?: string
          user_id?: string
        }
        Update: {
          notification_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_notification_reads_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "admin_notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          kind: string
          link: string | null
          source_key: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          kind: string
          link?: string | null
          source_key?: string | null
          title: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          link?: string | null
          source_key?: string | null
          title?: string
        }
        Relationships: []
      }
      admin_record_notes: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          record_key: string
          record_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body: string
          created_at?: string
          id?: string
          record_key: string
          record_type: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          record_key?: string
          record_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_saved_views: {
        Row: {
          created_at: string
          id: string
          module: string
          name: string
          state: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          module: string
          name: string
          state: NonNullable<Json>
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          module?: string
          name?: string
          state?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      admin_settings: {
        Row: {
          allow_manual_prepaid: boolean
          email_new_donation: boolean
          email_new_fundraiser: boolean
          followup_ai_writing: boolean
          followup_last_run_at: string | null
          followup_live_sending: boolean
          id: number
          include_trial_stats: boolean
          notification_recipients: string[]
          require_fundraiser_approval: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          allow_manual_prepaid?: boolean
          email_new_donation?: boolean
          email_new_fundraiser?: boolean
          followup_ai_writing?: boolean
          followup_last_run_at?: string | null
          followup_live_sending?: boolean
          id?: number
          include_trial_stats?: boolean
          notification_recipients?: string[]
          require_fundraiser_approval?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          allow_manual_prepaid?: boolean
          email_new_donation?: boolean
          email_new_fundraiser?: boolean
          followup_ai_writing?: boolean
          followup_last_run_at?: string | null
          followup_live_sending?: boolean
          id?: number
          include_trial_stats?: boolean
          notification_recipients?: string[]
          require_fundraiser_approval?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      admin_task_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body: string
          created_at?: string
          id?: string
          task_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_task_comments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "admin_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_tasks: {
        Row: {
          assignee_id: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          linked_id: string | null
          linked_type: string | null
          priority: string
          source_key: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          linked_id?: string | null
          linked_type?: string | null
          priority?: string
          source_key?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assignee_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          linked_id?: string | null
          linked_type?: string | null
          priority?: string
          source_key?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      allowed_signups: {
        Row: {
          created_at: string
          email: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
        }
        Update: {
          created_at?: string
          email?: string
        }
        Relationships: []
      }
      blocked_attempts: {
        Row: {
          context: string
          conversation_id: string | null
          created_at: string
          fundraiser_id: string | null
          id: string
          masked_excerpt: string | null
          matched_rules: string[]
          sender_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          context?: string
          conversation_id?: string | null
          created_at?: string
          fundraiser_id?: string | null
          id?: string
          masked_excerpt?: string | null
          matched_rules?: string[]
          sender_id: string
          status?: string
        }
        Update: {
          context?: string
          conversation_id?: string | null
          created_at?: string
          fundraiser_id?: string | null
          id?: string
          masked_excerpt?: string | null
          matched_rules?: string[]
          sender_id?: string
          status?: string
        }
        Relationships: []
      }
      brand_procurement_map: {
        Row: {
          brand_name: string
          created_at: string
          id: string
          is_active: boolean
          notes: string | null
          provider: string
          tremendous_product_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_name: string
          created_at?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          provider?: string
          tremendous_product_id: string
          updated_at?: string
        }
        Update: {
          brand_name?: string
          created_at?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          provider?: string
          tremendous_product_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      card_donation_secrets: {
        Row: {
          card_donation_id: string
          code: string | null
          pin: string | null
          redemption_url: string | null
        }
        ComputedFields: never
        Insert: {
          card_donation_id: string
          code?: string | null
          pin?: string | null
          redemption_url?: string | null
        }
        Update: {
          card_donation_id?: string
          code?: string | null
          pin?: string | null
          redemption_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "card_donation_secrets_card_donation_id_fkey"
            columns: ["card_donation_id"]
            isOneToOne: true
            referencedRelation: "card_donations"
            referencedColumns: ["id"]
          },
        ]
      }
      card_donations: {
        Row: {
          accepted_value: number | null
          card_type: string
          code_hint: string | null
          coupon_id: string | null
          created_at: string
          decline_reason: string | null
          discount_text: string | null
          donor_email: string | null
          donor_name: string | null
          donor_user_id: string | null
          expires_on: string | null
          fundraiser_id: string | null
          id: string
          is_anonymous: boolean
          note: string | null
          photo_path: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          store_name: string
          terms: string | null
          terms_version: string | null
          value: number | null
        }
        ComputedFields: never
        Insert: {
          accepted_value?: number | null
          card_type: string
          code_hint?: string | null
          coupon_id?: string | null
          created_at?: string
          decline_reason?: string | null
          discount_text?: string | null
          donor_email?: string | null
          donor_name?: string | null
          donor_user_id?: string | null
          expires_on?: string | null
          fundraiser_id?: string | null
          id?: string
          is_anonymous?: boolean
          note?: string | null
          photo_path?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          store_name: string
          terms?: string | null
          terms_version?: string | null
          value?: number | null
        }
        Update: {
          accepted_value?: number | null
          card_type?: string
          code_hint?: string | null
          coupon_id?: string | null
          created_at?: string
          decline_reason?: string | null
          discount_text?: string | null
          donor_email?: string | null
          donor_name?: string | null
          donor_user_id?: string | null
          expires_on?: string | null
          fundraiser_id?: string | null
          id?: string
          is_anonymous?: boolean
          note?: string | null
          photo_path?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          store_name?: string
          terms?: string | null
          terms_version?: string | null
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "card_donations_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_donations_fundraiser_id_fkey"
            columns: ["fundraiser_id"]
            isOneToOne: false
            referencedRelation: "fundraisers"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          description: string | null
          icon: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      cms_content: {
        Row: {
          content_key: string
          content_type: string
          content_value: string
          created_at: string
          id: string
          section: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          content_key: string
          content_type?: string
          content_value?: string
          created_at?: string
          id?: string
          section?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          content_key?: string
          content_type?: string
          content_value?: string
          created_at?: string
          id?: string
          section?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      cms_faq: {
        Row: {
          answer: string
          category: string
          created_at: string
          display_order: number
          id: string
          is_published: boolean
          question: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          category?: string
          created_at?: string
          display_order?: number
          id?: string
          is_published?: boolean
          question: string
        }
        Update: {
          answer?: string
          category?: string
          created_at?: string
          display_order?: number
          id?: string
          is_published?: boolean
          question?: string
        }
        Relationships: []
      }
      cms_posts: {
        Row: {
          author_id: string | null
          category: string
          content: string
          cover_image_url: string | null
          created_at: string
          excerpt: string | null
          id: string
          is_published: boolean
          meta_description: string | null
          meta_title: string | null
          published_at: string | null
          slug: string
          tags: string[] | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          category?: string
          content?: string
          cover_image_url?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          is_published?: boolean
          meta_description?: string | null
          meta_title?: string | null
          published_at?: string | null
          slug: string
          tags?: string[] | null
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          category?: string
          content?: string
          cover_image_url?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          is_published?: boolean
          meta_description?: string | null
          meta_title?: string | null
          published_at?: string | null
          slug?: string
          tags?: string[] | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      cms_stories: {
        Row: {
          amount_raised: number
          category: string
          created_at: string
          display_order: number
          donors_count: number
          full_story: string | null
          goal: number
          id: string
          image_url: string | null
          impact: string | null
          is_published: boolean
          location: string | null
          name: string
          short_story: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_raised?: number
          category?: string
          created_at?: string
          display_order?: number
          donors_count?: number
          full_story?: string | null
          goal?: number
          id?: string
          image_url?: string | null
          impact?: string | null
          is_published?: boolean
          location?: string | null
          name: string
          short_story: string
          updated_at?: string
        }
        Update: {
          amount_raised?: number
          category?: string
          created_at?: string
          display_order?: number
          donors_count?: number
          full_story?: string | null
          goal?: number
          id?: string
          image_url?: string | null
          impact?: string | null
          is_published?: boolean
          location?: string | null
          name?: string
          short_story?: string
          updated_at?: string
        }
        Relationships: []
      }
      cms_testimonials: {
        Row: {
          consent_at: string | null
          created_at: string
          display_order: number
          id: string
          image_url: string | null
          is_anonymous: boolean
          is_published: boolean
          location: string | null
          name: string
          quote: string
          role: string
          role_label: string
          status: string
          submitted_by: string | null
          submitter_role: string | null
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          consent_at?: string | null
          created_at?: string
          display_order?: number
          id?: string
          image_url?: string | null
          is_anonymous?: boolean
          is_published?: boolean
          location?: string | null
          name: string
          quote: string
          role?: string
          role_label?: string
          status?: string
          submitted_by?: string | null
          submitter_role?: string | null
          verified?: boolean
        }
        Update: {
          consent_at?: string | null
          created_at?: string
          display_order?: number
          id?: string
          image_url?: string | null
          is_anonymous?: boolean
          is_published?: boolean
          location?: string | null
          name?: string
          quote?: string
          role?: string
          role_label?: string
          status?: string
          submitted_by?: string | null
          submitter_role?: string | null
          verified?: boolean
        }
        Relationships: []
      }
      comment_likes: {
        Row: {
          comment_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "fundraiser_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_messages: {
        Row: {
          confirmation_email_status: string
          created_at: string
          email: string
          handled_at: string | null
          handled_by: string | null
          id: string
          message: string
          name: string
          page: string | null
          phone: string | null
          sms_consent: boolean
          sms_consent_at: string | null
          sms_consent_version: string | null
          state: string
          status: string
          support_email_status: string
          topic: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          confirmation_email_status?: string
          created_at?: string
          email: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          message: string
          name: string
          page?: string | null
          phone?: string | null
          sms_consent?: boolean
          sms_consent_at?: string | null
          sms_consent_version?: string | null
          state: string
          status?: string
          support_email_status?: string
          topic: string
          user_id?: string | null
        }
        Update: {
          confirmation_email_status?: string
          created_at?: string
          email?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          message?: string
          name?: string
          page?: string | null
          phone?: string | null
          sms_consent?: boolean
          sms_consent_at?: string | null
          sms_consent_version?: string | null
          state?: string
          status?: string
          support_email_status?: string
          topic?: string
          user_id?: string | null
        }
        Relationships: []
      }
      contact_rate_limits: {
        Row: {
          created_at: string
          id: number
          ip_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          ip_hash: string
        }
        Update: {
          created_at?: string
          id?: number
          ip_hash?: string
        }
        Relationships: []
      }
      content_reports: {
        Row: {
          admin_notes: string | null
          created_at: string
          details: string | null
          fundraiser_id: string | null
          id: string
          reason: string
          reporter_id: string
          status: string
          target_id: string
          target_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          details?: string | null
          fundraiser_id?: string | null
          id?: string
          reason: string
          reporter_id: string
          status?: string
          target_id: string
          target_type: string
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          details?: string | null
          fundraiser_id?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          status?: string
          target_id?: string
          target_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      conversation_reads: {
        Row: {
          archived: boolean
          conversation_id: string
          last_read_at: string
          muted: boolean
          pinned: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          conversation_id: string
          last_read_at?: string
          muted?: boolean
          pinned?: boolean
          user_id: string
        }
        Update: {
          archived?: boolean
          conversation_id?: string
          last_read_at?: string
          muted?: boolean
          pinned?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_reads_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          blocked_by: string | null
          created_at: string
          fundraiser_id: string | null
          id: string
          kind: string
          last_message_at: string
          member_id: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          status: string
          status_before_removal: string | null
          supporter_id: string
          team_read_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_by?: string | null
          created_at?: string
          fundraiser_id?: string | null
          id?: string
          kind?: string
          last_message_at?: string
          member_id?: string | null
          removed_at?: string | null
          removed_by?: string | null
          removed_reason?: string | null
          status?: string
          status_before_removal?: string | null
          supporter_id: string
          team_read_at?: string | null
          updated_at?: string
        }
        Update: {
          blocked_by?: string | null
          created_at?: string
          fundraiser_id?: string | null
          id?: string
          kind?: string
          last_message_at?: string
          member_id?: string | null
          removed_at?: string | null
          removed_by?: string | null
          removed_reason?: string | null
          status?: string
          status_before_removal?: string | null
          supporter_id?: string
          team_read_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_fundraiser_id_fkey"
            columns: ["fundraiser_id"]
            isOneToOne: false
            referencedRelation: "fundraisers"
            referencedColumns: ["id"]
          },
        ]
      }
      coupon_claims: {
        Row: {
          claimed_at: string
          coupon_id: string
          id: string
          recipient_id: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          coupon_id: string
          id?: string
          recipient_id: string
          used_at?: string | null
        }
        Update: {
          claimed_at?: string
          coupon_id?: string
          id?: string
          recipient_id?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "coupon_claims_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: true
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_claims_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      coupon_owner_alerts: {
        Row: {
          coupon_id: string
          created_at: string
          credential_version: number
          fundraiser_id: string
          id: string
          last_error: string | null
          resend_id: string | null
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          coupon_id: string
          created_at?: string
          credential_version: number
          fundraiser_id: string
          id?: string
          last_error?: string | null
          resend_id?: string | null
          sent_at?: string | null
        }
        Update: {
          coupon_id?: string
          created_at?: string
          credential_version?: number
          fundraiser_id?: string
          id?: string
          last_error?: string | null
          resend_id?: string | null
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "coupon_owner_alerts_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
        ]
      }
      coupon_procurement_batches: {
        Row: {
          brand_name: string
          coupon_value: number
          created_at: string
          id: string
          name: string | null
          notes: string | null
          total_cost: number | null
          total_count: number
          uploaded_by: string | null
          vendor: string | null
        }
        ComputedFields: never
        Insert: {
          brand_name: string
          coupon_value: number
          created_at?: string
          id?: string
          name?: string | null
          notes?: string | null
          total_cost?: number | null
          total_count: number
          uploaded_by?: string | null
          vendor?: string | null
        }
        Update: {
          brand_name?: string
          coupon_value?: number
          created_at?: string
          id?: string
          name?: string | null
          notes?: string | null
          total_cost?: number | null
          total_count?: number
          uploaded_by?: string | null
          vendor?: string | null
        }
        Relationships: []
      }
      coupon_receipts: {
        Row: {
          bytes: number | null
          coupon_id: string
          created_at: string
          height: number | null
          hidden_at: string | null
          hidden_by: string | null
          id: string
          storage_path: string
          uploaded_by: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          bytes?: number | null
          coupon_id: string
          created_at?: string
          height?: number | null
          hidden_at?: string | null
          hidden_by?: string | null
          id?: string
          storage_path: string
          uploaded_by: string
          width?: number | null
        }
        Update: {
          bytes?: number | null
          coupon_id?: string
          created_at?: string
          height?: number | null
          hidden_at?: string | null
          hidden_by?: string | null
          id?: string
          storage_path?: string
          uploaded_by?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "coupon_receipts_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
        ]
      }
      coupon_reveal_log: {
        Row: {
          coupon_id: string
          created_at: string
          first_reveal: boolean
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coupon_id: string
          created_at?: string
          first_reveal?: boolean
          id?: string
          user_id: string
        }
        Update: {
          coupon_id?: string
          created_at?: string
          first_reveal?: boolean
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coupon_reveal_log_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
        ]
      }
      coupon_sources: {
        Row: {
          confirmation_count: number
          confirmation_sent_at: string | null
          created_at: string
          created_by: string | null
          donor_email: string | null
          donor_name: string | null
          donor_user_id: string | null
          fundraiser_id: string
          id: string
          is_anonymous: boolean
          public_credit: string
          source_label: string | null
        }
        ComputedFields: never
        Insert: {
          confirmation_count?: number
          confirmation_sent_at?: string | null
          created_at?: string
          created_by?: string | null
          donor_email?: string | null
          donor_name?: string | null
          donor_user_id?: string | null
          fundraiser_id: string
          id?: string
          is_anonymous?: boolean
          public_credit?: string
          source_label?: string | null
        }
        Update: {
          confirmation_count?: number
          confirmation_sent_at?: string | null
          created_at?: string
          created_by?: string | null
          donor_email?: string | null
          donor_name?: string | null
          donor_user_id?: string | null
          fundraiser_id?: string
          id?: string
          is_anonymous?: boolean
          public_credit?: string
          source_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "coupon_sources_fundraiser_id_fkey"
            columns: ["fundraiser_id"]
            isOneToOne: false
            referencedRelation: "fundraisers"
            referencedColumns: ["id"]
          },
        ]
      }
      coupons: {
        Row: {
          batch_id: string | null
          brand_change_reason: string | null
          card_exp: string | null
          card_last4: string | null
          category: string | null
          category_id: string | null
          claimed_at: string | null
          code: string | null
          code_hint: string | null
          code_pin: string | null
          created_at: string
          credential_type: string | null
          credential_version: number
          cvv_purged_at: string | null
          description: string | null
          discount_percent: number | null
          donation_id: string | null
          donor_id: string | null
          expected_value: number | null
          expiry_date: string | null
          has_credential: boolean | null
          id: string
          issued_brand: string | null
          last_procurement_at: string | null
          last_procurement_error: string | null
          min_purchase: number | null
          partner_id: string | null
          procurement_attempts: number
          recipient_instructions: string | null
          redeemed_at: string | null
          redeemed_by: string | null
          redemption_url: string | null
          reserved_at: string | null
          reserved_by: string | null
          returned_at: string | null
          returned_from_coupon_id: string | null
          returned_from_fundraiser_id: string | null
          reveal_reminder_resend_id: string | null
          reveal_reminder_sent_at: string | null
          revealed_at: string | null
          revealed_by: string | null
          secret_cipher: Json | null
          source_id: string | null
          status: Database["public"]["Enums"]["coupon_status"]
          store_name: string
          title: string
          tremendous_order_id: string | null
          tremendous_reward_id: string | null
          updated_at: string
          used_at: string | null
          used_category: string | null
          used_note: string | null
          used_source: string | null
          value: number | null
          value_expires_on: string | null
          void_reason: string | null
          voided_at: string | null
          _cred_mask: string | null
        }
        ComputedFields: "_cred_mask"
        Insert: {
          batch_id?: string | null
          brand_change_reason?: string | null
          card_exp?: string | null
          card_last4?: string | null
          category?: string | null
          category_id?: string | null
          claimed_at?: string | null
          code?: string | null
          code_hint?: never
          code_pin?: string | null
          created_at?: string
          credential_type?: string | null
          credential_version?: number
          cvv_purged_at?: string | null
          description?: string | null
          discount_percent?: number | null
          donation_id?: string | null
          donor_id?: string | null
          expected_value?: number | null
          expiry_date?: string | null
          has_credential?: never
          id?: string
          issued_brand?: string | null
          last_procurement_at?: string | null
          last_procurement_error?: string | null
          min_purchase?: number | null
          partner_id?: string | null
          procurement_attempts?: number
          recipient_instructions?: string | null
          redeemed_at?: string | null
          redeemed_by?: string | null
          redemption_url?: string | null
          reserved_at?: string | null
          reserved_by?: string | null
          returned_at?: string | null
          returned_from_coupon_id?: string | null
          returned_from_fundraiser_id?: string | null
          reveal_reminder_resend_id?: string | null
          reveal_reminder_sent_at?: string | null
          revealed_at?: string | null
          revealed_by?: string | null
          secret_cipher?: Json | null
          source_id?: string | null
          status?: Database["public"]["Enums"]["coupon_status"]
          store_name: string
          title: string
          tremendous_order_id?: string | null
          tremendous_reward_id?: string | null
          updated_at?: string
          used_at?: string | null
          used_category?: string | null
          used_note?: string | null
          used_source?: string | null
          value?: number | null
          value_expires_on?: string | null
          void_reason?: string | null
          voided_at?: string | null
        }
        Update: {
          batch_id?: string | null
          brand_change_reason?: string | null
          card_exp?: string | null
          card_last4?: string | null
          category?: string | null
          category_id?: string | null
          claimed_at?: string | null
          code?: string | null
          code_hint?: never
          code_pin?: string | null
          created_at?: string
          credential_type?: string | null
          credential_version?: number
          cvv_purged_at?: string | null
          description?: string | null
          discount_percent?: number | null
          donation_id?: string | null
          donor_id?: string | null
          expected_value?: number | null
          expiry_date?: string | null
          has_credential?: never
          id?: string
          issued_brand?: string | null
          last_procurement_at?: string | null
          last_procurement_error?: string | null
          min_purchase?: number | null
          partner_id?: string | null
          procurement_attempts?: number
          recipient_instructions?: string | null
          redeemed_at?: string | null
          redeemed_by?: string | null
          redemption_url?: string | null
          reserved_at?: string | null
          reserved_by?: string | null
          returned_at?: string | null
          returned_from_coupon_id?: string | null
          returned_from_fundraiser_id?: string | null
          reveal_reminder_resend_id?: string | null
          reveal_reminder_sent_at?: string | null
          revealed_at?: string | null
          revealed_by?: string | null
          secret_cipher?: Json | null
          source_id?: string | null
          status?: Database["public"]["Enums"]["coupon_status"]
          store_name?: string
          title?: string
          tremendous_order_id?: string | null
          tremendous_reward_id?: string | null
          updated_at?: string
          used_at?: string | null
          used_category?: string | null
          used_note?: string | null
          used_source?: string | null
          value?: number | null
          value_expires_on?: string | null
          void_reason?: string | null
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "coupons_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "coupon_procurement_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupons_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupons_donation_id_fkey"
            columns: ["donation_id"]
            isOneToOne: false
            referencedRelation: "donations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupons_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupons_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "coupon_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      donation_brand_topups: {
        Row: {
          amount: number
          brand: string
          created_at: string
          created_by: string | null
          donation_id: string
          id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          brand: string
          created_at?: string
          created_by?: string | null
          donation_id: string
          id?: string
          reason: string
        }
        Update: {
          amount?: number
          brand?: string
          created_at?: string
          created_by?: string | null
          donation_id?: string
          id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "donation_brand_topups_donation_id_fkey"
            columns: ["donation_id"]
            isOneToOne: false
            referencedRelation: "donations"
            referencedColumns: ["id"]
          },
        ]
      }
      donation_brands: {
        Row: {
          allocated_amount: number
          allocation_percent: number
          brand_name: string
          created_at: string
          donation_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          allocated_amount: number
          allocation_percent: number
          brand_name: string
          created_at?: string
          donation_id: string
          id?: string
        }
        Update: {
          allocated_amount?: number
          allocation_percent?: number
          brand_name?: string
          created_at?: string
          donation_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "donation_brands_donation_id_fkey"
            columns: ["donation_id"]
            isOneToOne: false
            referencedRelation: "donations"
            referencedColumns: ["id"]
          },
        ]
      }
      donation_impact_tokens: {
        Row: {
          created_at: string
          donation_id: string
          expires_at: string
          id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          donation_id: string
          expires_at: string
          id?: string
          token_hash: string
        }
        Update: {
          created_at?: string
          donation_id?: string
          expires_at?: string
          id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "donation_impact_tokens_donation_id_fkey"
            columns: ["donation_id"]
            isOneToOne: false
            referencedRelation: "donations"
            referencedColumns: ["id"]
          },
        ]
      }
      donations: {
        Row: {
          amount: number
          amount_paid: number | null
          brand_partner: string | null
          category_id: string | null
          created_at: string
          currency: string | null
          decline_reason: string | null
          donor_email: string | null
          donor_id: string | null
          donor_name: string | null
          fee_covered_amount: number
          fundraiser_id: string | null
          id: string
          is_anonymous: boolean | null
          message: string | null
          net_amount: number | null
          payment_method: string | null
          payment_provider: string | null
          receipt_url: string | null
          region: string | null
          status: string | null
          stripe_fee: number | null
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          tip_amount: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          amount_paid?: number | null
          brand_partner?: string | null
          category_id?: string | null
          created_at?: string
          currency?: string | null
          decline_reason?: string | null
          donor_email?: string | null
          donor_id?: string | null
          donor_name?: string | null
          fee_covered_amount?: number
          fundraiser_id?: string | null
          id?: string
          is_anonymous?: boolean | null
          message?: string | null
          net_amount?: number | null
          payment_method?: string | null
          payment_provider?: string | null
          receipt_url?: string | null
          region?: string | null
          status?: string | null
          stripe_fee?: number | null
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          tip_amount?: number
        }
        Update: {
          amount?: number
          amount_paid?: number | null
          brand_partner?: string | null
          category_id?: string | null
          created_at?: string
          currency?: string | null
          decline_reason?: string | null
          donor_email?: string | null
          donor_id?: string | null
          donor_name?: string | null
          fee_covered_amount?: number
          fundraiser_id?: string | null
          id?: string
          is_anonymous?: boolean | null
          message?: string | null
          net_amount?: number | null
          payment_method?: string | null
          payment_provider?: string | null
          receipt_url?: string | null
          region?: string | null
          status?: string | null
          stripe_fee?: number | null
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          tip_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "donations_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donations_fundraiser_id_fkey"
            columns: ["fundraiser_id"]
            isOneToOne: false
            referencedRelation: "fundraisers"
            referencedColumns: ["id"]
          },
        ]
      }
      donor_impact_events: {
        Row: {
          coupon_id: string
          created_at: string
          donation_id: string
          emailed_at: string | null
          id: string
          kind: string
          last_error: string | null
          resend_id: string | null
          skipped_reason: string | null
        }
        ComputedFields: never
        Insert: {
          coupon_id: string
          created_at?: string
          donation_id: string
          emailed_at?: string | null
          id?: string
          kind: string
          last_error?: string | null
          resend_id?: string | null
          skipped_reason?: string | null
        }
        Update: {
          coupon_id?: string
          created_at?: string
          donation_id?: string
          emailed_at?: string | null
          id?: string
          kind?: string
          last_error?: string | null
          resend_id?: string | null
          skipped_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "donor_impact_events_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donor_impact_events_donation_id_fkey"
            columns: ["donation_id"]
            isOneToOne: false
            referencedRelation: "donations"
            referencedColumns: ["id"]
          },
        ]
      }
      donor_payment_profiles: {
        Row: {
          created_at: string
          square_customer_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          square_customer_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          square_customer_id?: string
          user_id?: string
        }
        Relationships: []
      }
      email_automations: {
        Row: {
          enabled: boolean
          enabled_at: string
          key: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          enabled_at?: string
          key: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enabled?: boolean
          enabled_at?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      email_campaigns: {
        Row: {
          audience_type: string
          created_at: string
          created_by: string | null
          html_content: string
          id: string
          preview_text: string | null
          reply_to: string | null
          scheduled_for: string | null
          segment_id: string | null
          sender_email: string
          sent_at: string | null
          sent_count: number
          status: string
          subject: string
          template_id: string | null
          test_recipients: string[] | null
          total_recipients: number
          tracking_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience_type?: string
          created_at?: string
          created_by?: string | null
          html_content?: string
          id?: string
          preview_text?: string | null
          reply_to?: string | null
          scheduled_for?: string | null
          segment_id?: string | null
          sender_email?: string
          sent_at?: string | null
          sent_count?: number
          status?: string
          subject: string
          template_id?: string | null
          test_recipients?: string[] | null
          total_recipients?: number
          tracking_enabled?: boolean
          updated_at?: string
        }
        Update: {
          audience_type?: string
          created_at?: string
          created_by?: string | null
          html_content?: string
          id?: string
          preview_text?: string | null
          reply_to?: string | null
          scheduled_for?: string | null
          segment_id?: string | null
          sender_email?: string
          sent_at?: string | null
          sent_count?: number
          status?: string
          subject?: string
          template_id?: string | null
          test_recipients?: string[] | null
          total_recipients?: number
          tracking_enabled?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_campaigns_segment_id_fkey"
            columns: ["segment_id"]
            isOneToOne: false
            referencedRelation: "email_segments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_campaigns_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "email_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      email_events: {
        Row: {
          campaign_id: string | null
          created_at: string
          event_type: string
          id: string
          metadata: Json | null
          recipient_email: string | null
          subscriber_id: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          metadata?: Json | null
          recipient_email?: string | null
          subscriber_id?: string | null
          url?: string | null
        }
        Update: {
          campaign_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          metadata?: Json | null
          recipient_email?: string | null
          subscriber_id?: string | null
          url?: string | null
        }
        Relationships: []
      }
      email_inbox: {
        Row: {
          body: string | null
          created_at: string
          from_email: string
          from_name: string | null
          from_user_id: string | null
          handled_at: string | null
          handled_by: string | null
          id: string
          received_at: string
          resend_id: string
          status: string
          subject: string | null
          to_email: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          from_email: string
          from_name?: string | null
          from_user_id?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          received_at: string
          resend_id: string
          status?: string
          subject?: string | null
          to_email?: string | null
        }
        Update: {
          body?: string | null
          created_at?: string
          from_email?: string
          from_name?: string | null
          from_user_id?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          received_at?: string
          resend_id?: string
          status?: string
          subject?: string | null
          to_email?: string | null
        }
        Relationships: []
      }
      email_log: {
        Row: {
          attachments: Json | null
          body: string | null
          category: string
          cc_emails: string | null
          clicked_at: string | null
          content_html: string | null
          content_saved_at: string | null
          content_state: string | null
          content_text: string | null
          conversation_id: string | null
          delivered_at: string | null
          from_email: string | null
          fundraiser_id: string | null
          id: string
          last_event: string | null
          opened_at: string | null
          opens_tracked: boolean | null
          problem_at: string | null
          provider: string
          provider_id: string | null
          reply_to: string | null
          resend_id: string | null
          sent_at: string
          sent_by: string | null
          subject: string | null
          to_email: string
          to_user_id: string | null
          topic: string | null
          updated_at: string
          verified: boolean | null
        }
        ComputedFields: never
        Insert: {
          attachments?: Json | null
          body?: string | null
          category?: string
          cc_emails?: string | null
          clicked_at?: string | null
          content_html?: string | null
          content_saved_at?: string | null
          content_state?: string | null
          content_text?: string | null
          conversation_id?: string | null
          delivered_at?: string | null
          from_email?: string | null
          fundraiser_id?: string | null
          id?: string
          last_event?: string | null
          opened_at?: string | null
          opens_tracked?: boolean | null
          problem_at?: string | null
          provider?: string
          provider_id?: string | null
          reply_to?: string | null
          resend_id?: string | null
          sent_at?: string
          sent_by?: string | null
          subject?: string | null
          to_email: string
          to_user_id?: string | null
          topic?: string | null
          updated_at?: string
          verified?: boolean | null
        }
        Update: {
          attachments?: Json | null
          body?: string | null
          category?: string
          cc_emails?: string | null
          clicked_at?: string | null
          content_html?: string | null
          content_saved_at?: string | null
          content_state?: string | null
          content_text?: string | null
          conversation_id?: string | null
          delivered_at?: string | null
          from_email?: string | null
          fundraiser_id?: string | null
          id?: string
          last_event?: string | null
          opened_at?: string | null
          opens_tracked?: boolean | null
          problem_at?: string | null
          provider?: string
          provider_id?: string | null
          reply_to?: string | null
          resend_id?: string | null
          sent_at?: string
          sent_by?: string | null
          subject?: string | null
          to_email?: string
          to_user_id?: string | null
          topic?: string | null
          updated_at?: string
          verified?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "email_log_fundraiser_id_fkey"
            columns: ["fundraiser_id"]
            isOneToOne: false
            referencedRelation: "fundraisers"
            referencedColumns: ["id"]
          },
        ]
      }
      email_log_sync: {
        Row: {
          backfill_after: string | null
          backfill_done: boolean
          id: number
          last_error: string | null
          last_run_at: string | null
          open_tracking: boolean | null
          open_tracking_checked_at: string | null
        }
        ComputedFields: never
        Insert: {
          backfill_after?: string | null
          backfill_done?: boolean
          id: number
          last_error?: string | null
          last_run_at?: string | null
          open_tracking?: boolean | null
          open_tracking_checked_at?: string | null
        }
        Update: {
          backfill_after?: string | null
          backfill_done?: boolean
          id?: number
          last_error?: string | null
          last_run_at?: string | null
          open_tracking?: boolean | null
          open_tracking_checked_at?: string | null
        }
        Relationships: []
      }
      email_segments: {
        Row: {
          created_at: string
          description: string | null
          filter_spec: NonNullable<Json>
          id: string
          last_count: number | null
          last_resolved_at: string | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          filter_spec?: NonNullable<Json>
          id?: string
          last_count?: number | null
          last_resolved_at?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          filter_spec?: NonNullable<Json>
          id?: string
          last_count?: number | null
          last_resolved_at?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      email_sent_copies: {
        Row: {
          logged: boolean
          resend_id: string
          seen_at: string
        }
        ComputedFields: never
        Insert: {
          logged?: boolean
          resend_id: string
          seen_at?: string
        }
        Update: {
          logged?: boolean
          resend_id?: string
          seen_at?: string
        }
        Relationships: []
      }
      email_subscribers: {
        Row: {
          created_at: string
          email: string
          engagement_score: number | null
          id: string
          last_click_at: string | null
          last_open_at: string | null
          name: string | null
          source: string
          subscribed: boolean
          subscribed_at: string
          tags: string[] | null
          unsubscribe_token: string
          unsubscribed_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          engagement_score?: number | null
          id?: string
          last_click_at?: string | null
          last_open_at?: string | null
          name?: string | null
          source?: string
          subscribed?: boolean
          subscribed_at?: string
          tags?: string[] | null
          unsubscribe_token?: string
          unsubscribed_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          engagement_score?: number | null
          id?: string
          last_click_at?: string | null
          last_open_at?: string | null
          name?: string | null
          source?: string
          subscribed?: boolean
          subscribed_at?: string
          tags?: string[] | null
          unsubscribe_token?: string
          unsubscribed_at?: string | null
        }
        Relationships: []
      }
      email_suppressions: {
        Row: {
          created_at: string
          email: string
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          source?: string
        }
        Update: {
          created_at?: string
          email?: string
          source?: string
        }
        Relationships: []
      }
      email_templates: {
        Row: {
          created_at: string
          created_by: string | null
          html_content: string
          id: string
          name: string
          preview_text: string | null
          subject: string
          tokens: string[] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          html_content?: string
          id?: string
          name: string
          preview_text?: string | null
          subject: string
          tokens?: string[] | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          html_content?: string
          id?: string
          name?: string
          preview_text?: string | null
          subject?: string
          tokens?: string[] | null
          updated_at?: string
        }
        Relationships: []
      }
      example_coupons: {
        Row: {
          brand_name: string
          created_at: string
          example_donation_id: string
          id: string
          issued_at: string
          received_at: string | null
          status: string
          used_at: string | null
          value: number
        }
        ComputedFields: never
        Insert: {
          brand_name: string
          created_at?: string
          example_donation_id: string
          id?: string
          issued_at?: string
          received_at?: string | null
          status?: string
          used_at?: string | null
          value: number
        }
        Update: {
          brand_name?: string
          created_at?: string
          example_donation_id?: string
          id?: string
          issued_at?: string
          received_at?: string | null
          status?: string
          used_at?: string | null
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "example_coupons_example_donation_id_fkey"
            columns: ["example_donation_id"]
            isOneToOne: false
            referencedRelation: "example_donations"
            referencedColumns: ["id"]
          },
        ]
      }
      example_donations: {
        Row: {
          amount: number
          brand_name: string
          created_at: string
          donor_name: string
          fundraiser_id: string
          id: string
          is_anonymous: boolean
          message: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          brand_name: string
          created_at?: string
          donor_name: string
          fundraiser_id: string
          id?: string
          is_anonymous?: boolean
          message?: string | null
        }
        Update: {
          amount?: number
          brand_name?: string
          created_at?: string
          donor_name?: string
          fundraiser_id?: string
          id?: string
          is_anonymous?: boolean
          message?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "example_donations_fundraiser_id_fkey"
            columns: ["fundraiser_id"]
            isOneToOne: false
            referencedRelation: "fundraisers"
            referencedColumns: ["id"]
          },
        ]
      }
      featured_stories: {
        Row: {
          amount_raised: number
          brand_partners: string[] | null
          category: string
          created_at: string
          display_order: number
          donors_count: number
          full_story: string | null
          goal: number
          headline: string
          id: string
          impact: string | null
          is_active: boolean
          location: string
          name: string
          short_story: string
          story_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_raised?: number
          brand_partners?: string[] | null
          category?: string
          created_at?: string
          display_order?: number
          donors_count?: number
          full_story?: string | null
          goal?: number
          headline?: string
          id?: string
          impact?: string | null
          is_active?: boolean
          location?: string
          name: string
          short_story?: string
          story_key: string
          updated_at?: string
        }
        Update: {
          amount_raised?: number
          brand_partners?: string[] | null
          category?: string
          created_at?: string
          display_order?: number
          donors_count?: number
          full_story?: string | null
          goal?: number
          headline?: string
          id?: string
          impact?: string | null
          is_active?: boolean
          location?: string
          name?: string
          short_story?: string
          story_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      follows: {
        Row: {
          created_at: string
          followee_id: string
          follower_id: string
          notify: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followee_id: string
          follower_id: string
          notify?: boolean
        }
        Update: {
          created_at?: string
          followee_id?: string
          follower_id?: string
          notify?: boolean
        }
        Relationships: []
      }
      followup_nonces: {
        Row: {
          content_hash: string
          created_at: string
          email: string
          expires_at: string
          nonce: string
          send_id: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          content_hash: string
          created_at?: string
          email: string
          expires_at: string
          nonce: string
          send_id: string
          used_at?: string | null
        }
        Update: {
          content_hash?: string
          created_at?: string
          email?: string
          expires_at?: string
          nonce?: string
          send_id?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "followup_nonces_send_id_fkey"
            columns: ["send_id"]
            isOneToOne: false
            referencedRelation: "followup_sends"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_personas: {
        Row: {
          approved: boolean
          approved_at: string | null
          approved_by: string | null
          body: string | null
          created_at: string
          evidence: NonNullable<Json>
          id: string
          label: string
          persona_key: string
          signals: NonNullable<Json>
          subject: string | null
          updated_at: string
          version: number
          visitor_count: number
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          approved_at?: string | null
          approved_by?: string | null
          body?: string | null
          created_at?: string
          evidence?: NonNullable<Json>
          id?: string
          label: string
          persona_key: string
          signals?: NonNullable<Json>
          subject?: string | null
          updated_at?: string
          version?: number
          visitor_count?: number
        }
        Update: {
          approved?: boolean
          approved_at?: string | null
          approved_by?: string | null
          body?: string | null
          created_at?: string
          evidence?: NonNullable<Json>
          id?: string
          label?: string
          persona_key?: string
          signals?: NonNullable<Json>
          subject?: string | null
          updated_at?: string
          version?: number
          visitor_count?: number
        }
        Relationships: []
      }
      followup_sends: {
        Row: {
          ai_written: boolean
          attempt_id: string | null
          consent_id: string
          created_at: string
          due_at: string | null
          hubspot_note_id: string | null
          id: string
          last_activity_at: string | null
          pages: NonNullable<Json>
          persona_id: string
          persona_version: number
          provider_receipt: string | null
          reason: string | null
          sent_at: string | null
          sent_body: string | null
          sent_subject: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_written?: boolean
          attempt_id?: string | null
          consent_id: string
          created_at?: string
          due_at?: string | null
          hubspot_note_id?: string | null
          id?: string
          last_activity_at?: string | null
          pages?: NonNullable<Json>
          persona_id: string
          persona_version: number
          provider_receipt?: string | null
          reason?: string | null
          sent_at?: string | null
          sent_body?: string | null
          sent_subject?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          ai_written?: boolean
          attempt_id?: string | null
          consent_id?: string
          created_at?: string
          due_at?: string | null
          hubspot_note_id?: string | null
          id?: string
          last_activity_at?: string | null
          pages?: NonNullable<Json>
          persona_id?: string
          persona_version?: number
          provider_receipt?: string | null
          reason?: string | null
          sent_at?: string | null
          sent_body?: string | null
          sent_subject?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "followup_sends_consent_id_fkey"
            columns: ["consent_id"]
            isOneToOne: false
            referencedRelation: "visitor_consents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_sends_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "followup_personas"
            referencedColumns: ["id"]
          },
        ]
      }
      fundraiser_comments: {
        Row: {
          body: string
          created_at: string
          display_name: string
          fundraiser_id: string
          hidden_by: string | null
          id: string
          is_hidden: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          display_name: string
          fundraiser_id: string
          hidden_by?: string | null
          id?: string
          is_hidden?: boolean
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          display_name?: string
          fundraiser_id?: string
          hidden_by?: string | null
          id?: string
          is_hidden?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fundraiser_comments_fundraiser_id_fkey"
            columns: ["fundraiser_id"]
            isOneToOne: false
            referencedRelation: "fundraisers"
            referencedColumns: ["id"]
          },
        ]
      }
      fundraiser_images: {
        Row: {
          created_at: string | null
          display_order: number
          fundraiser_id: string
          id: string
          image_url: string
          is_primary: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          display_order?: number
          fundraiser_id: string
          id?: string
          image_url: string
          is_primary?: boolean | null
        }
        Update: {
          created_at?: string | null
          display_order?: number
          fundraiser_id?: string
          id?: string
          image_url?: string
          is_primary?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "fundraiser_images_fundraiser_id_fkey"
            columns: ["fundraiser_id"]
            isOneToOne: false
            referencedRelation: "fundraisers"
            referencedColumns: ["id"]
          },
        ]
      }
      fundraiser_team: {
        Row: {
          created_at: string
          fundraiser_id: string
          id: string
          invite_email: string | null
          invite_token_hash: string | null
          invited_by: string | null
          role: string
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fundraiser_id: string
          id?: string
          invite_email?: string | null
          invite_token_hash?: string | null
          invited_by?: string | null
          role?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          fundraiser_id?: string
          id?: string
          invite_email?: string | null
          invite_token_hash?: string | null
          invited_by?: string | null
          role?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fundraiser_team_fundraiser_id_fkey"
            columns: ["fundraiser_id"]
            isOneToOne: false
            referencedRelation: "fundraisers"
            referencedColumns: ["id"]
          },
        ]
      }
      fundraiser_updates: {
        Row: {
          author_id: string
          body: string
          created_at: string
          fundraiser_id: string
          id: string
          image_url: string | null
          notify_donors: boolean
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          fundraiser_id: string
          id?: string
          image_url?: string | null
          notify_donors?: boolean
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          fundraiser_id?: string
          id?: string
          image_url?: string | null
          notify_donors?: boolean
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fundraiser_updates_fundraiser_id_fkey"
            columns: ["fundraiser_id"]
            isOneToOne: false
            referencedRelation: "fundraisers"
            referencedColumns: ["id"]
          },
        ]
      }
      fundraisers: {
        Row: {
          allow_messages: boolean
          amount_raised: number | null
          archived_at: string | null
          archived_by: string | null
          beneficiary_display_name: string | null
          beneficiary_type: string
          category: string
          city: string | null
          country: string | null
          cover_photo_url: string | null
          created_at: string | null
          donors_count: number | null
          example_organizer: string | null
          featured_order: number | null
          help_categories: string[]
          id: string
          is_example: boolean
          is_long_term: boolean | null
          monthly_goal: number
          preferred_brands: string[]
          rejection_reason: string | null
          show_beneficiary_name: boolean
          show_full_name: boolean
          similar_stores_ok: boolean
          state_code: string | null
          status: string | null
          story: string
          title: string
          unique_slug: string | null
          updated_at: string | null
          user_id: string
          zip_code: string | null
        }
        ComputedFields: never
        Insert: {
          allow_messages?: boolean
          amount_raised?: number | null
          archived_at?: string | null
          archived_by?: string | null
          beneficiary_display_name?: string | null
          beneficiary_type: string
          category: string
          city?: string | null
          country?: string | null
          cover_photo_url?: string | null
          created_at?: string | null
          donors_count?: number | null
          example_organizer?: string | null
          featured_order?: number | null
          help_categories?: string[]
          id?: string
          is_example?: boolean
          is_long_term?: boolean | null
          monthly_goal: number
          preferred_brands?: string[]
          rejection_reason?: string | null
          show_beneficiary_name?: boolean
          show_full_name?: boolean
          similar_stores_ok?: boolean
          state_code?: string | null
          status?: string | null
          story: string
          title: string
          unique_slug?: string | null
          updated_at?: string | null
          user_id: string
          zip_code?: string | null
        }
        Update: {
          allow_messages?: boolean
          amount_raised?: number | null
          archived_at?: string | null
          archived_by?: string | null
          beneficiary_display_name?: string | null
          beneficiary_type?: string
          category?: string
          city?: string | null
          country?: string | null
          cover_photo_url?: string | null
          created_at?: string | null
          donors_count?: number | null
          example_organizer?: string | null
          featured_order?: number | null
          help_categories?: string[]
          id?: string
          is_example?: boolean
          is_long_term?: boolean | null
          monthly_goal?: number
          preferred_brands?: string[]
          rejection_reason?: string | null
          show_beneficiary_name?: boolean
          show_full_name?: boolean
          similar_stores_ok?: boolean
          state_code?: string | null
          status?: string | null
          story?: string
          title?: string
          unique_slug?: string | null
          updated_at?: string | null
          user_id?: string
          zip_code?: string | null
        }
        Relationships: []
      }
      gift_codes: {
        Row: {
          amount: number
          claimed_at: string | null
          claimed_by: string | null
          code: string
          created_at: string | null
          donation_id: string | null
          donor_id: string | null
          donor_name: string | null
          expires_at: string | null
          id: string
          message: string | null
          recipient_email: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          claimed_at?: string | null
          claimed_by?: string | null
          code: string
          created_at?: string | null
          donation_id?: string | null
          donor_id?: string | null
          donor_name?: string | null
          expires_at?: string | null
          id?: string
          message?: string | null
          recipient_email?: string | null
          status?: string | null
        }
        Update: {
          amount?: number
          claimed_at?: string | null
          claimed_by?: string | null
          code?: string
          created_at?: string | null
          donation_id?: string | null
          donor_id?: string | null
          donor_name?: string | null
          expires_at?: string | null
          id?: string
          message?: string | null
          recipient_email?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gift_codes_donation_id_fkey"
            columns: ["donation_id"]
            isOneToOne: false
            referencedRelation: "donations"
            referencedColumns: ["id"]
          },
        ]
      }
      gold_coin_ledger: {
        Row: {
          coins: number
          created_at: string
          credited_at: string | null
          donation_id: string
          donor_email: string | null
          entry_type: string
          id: string
          needs_review: boolean
          note: string | null
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          coins: number
          created_at?: string
          credited_at?: string | null
          donation_id: string
          donor_email?: string | null
          entry_type?: string
          id?: string
          needs_review?: boolean
          note?: string | null
          status?: string
          user_id?: string | null
        }
        Update: {
          coins?: number
          created_at?: string
          credited_at?: string | null
          donation_id?: string
          donor_email?: string | null
          entry_type?: string
          id?: string
          needs_review?: boolean
          note?: string | null
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      homepage_placements: {
        Row: {
          fundraiser_id: string
          hidden: boolean
          pinned: boolean
          position: number | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          fundraiser_id: string
          hidden?: boolean
          pinned?: boolean
          position?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          fundraiser_id?: string
          hidden?: boolean
          pinned?: boolean
          position?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "homepage_placements_fundraiser_id_fkey"
            columns: ["fundraiser_id"]
            isOneToOne: true
            referencedRelation: "fundraisers"
            referencedColumns: ["id"]
          },
        ]
      }
      impact_email_optouts: {
        Row: {
          created_at: string
          email: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
        }
        Update: {
          created_at?: string
          email?: string
        }
        Relationships: []
      }
      legal_acceptances: {
        Row: {
          accepted_at: string
          context: string
          fundraiser_id: string | null
          id: string
          terms_version: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          context: string
          fundraiser_id?: string | null
          id?: string
          terms_version: string
          user_id: string
        }
        Update: {
          accepted_at?: string
          context?: string
          fundraiser_id?: string | null
          id?: string
          terms_version?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_acceptances_fundraiser_id_fkey"
            columns: ["fundraiser_id"]
            isOneToOne: false
            referencedRelation: "fundraisers"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_cards: {
        Row: {
          card_number: string
          coupons_redeemed: number | null
          created_at: string | null
          id: string
          points_balance: number | null
          total_savings: number | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_number: string
          coupons_redeemed?: number | null
          created_at?: string | null
          id?: string
          points_balance?: number | null
          total_savings?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          card_number?: string
          coupons_redeemed?: number | null
          created_at?: string | null
          id?: string
          points_balance?: number | null
          total_savings?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      message_history: {
        Row: {
          conversation_id: string
          created_at: string
          id: string
          kind: string
          message_id: string
          previous_body: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          id?: string
          kind: string
          message_id: string
          previous_body: string
          sender_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          id?: string
          kind?: string
          message_id?: string
          previous_body?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_history_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_history_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          broadcast_id: string | null
          conversation_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          flags: string[]
          id: string
          reactions: NonNullable<Json>
          ref_coupon_id: string | null
          ref_donation_id: string | null
          ref_label: string | null
          removed_at: string | null
          removed_by: string | null
          removed_reason: string | null
          reply_to_id: string | null
          sender_id: string
          status: string
          status_before_removal: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          broadcast_id?: string | null
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          flags?: string[]
          id?: string
          reactions?: NonNullable<Json>
          ref_coupon_id?: string | null
          ref_donation_id?: string | null
          ref_label?: string | null
          removed_at?: string | null
          removed_by?: string | null
          removed_reason?: string | null
          reply_to_id?: string | null
          sender_id: string
          status?: string
          status_before_removal?: string | null
        }
        Update: {
          body?: string
          broadcast_id?: string | null
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          flags?: string[]
          id?: string
          reactions?: NonNullable<Json>
          ref_coupon_id?: string | null
          ref_donation_id?: string | null
          ref_label?: string | null
          removed_at?: string | null
          removed_by?: string | null
          removed_reason?: string | null
          reply_to_id?: string | null
          sender_id?: string
          status?: string
          status_before_removal?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_broadcast_id_fkey"
            columns: ["broadcast_id"]
            isOneToOne: false
            referencedRelation: "team_broadcasts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messaging_preferences: {
        Row: {
          email_notifications: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          email_notifications?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          email_notifications?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_queue: {
        Row: {
          created_at: string
          fundraiser_id: string | null
          id: string
          kind: string
          recipient_user_id: string
          ref_id: string | null
          scheduled_for: string
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fundraiser_id?: string | null
          id?: string
          kind: string
          recipient_user_id: string
          ref_id?: string | null
          scheduled_for?: string
          sent_at?: string | null
        }
        Update: {
          created_at?: string
          fundraiser_id?: string | null
          id?: string
          kind?: string
          recipient_user_id?: string
          ref_id?: string | null
          scheduled_for?: string
          sent_at?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      otp_codes: {
        Row: {
          attempts: number
          code: string
          created_at: string | null
          email: string
          expires_at: string
          id: string
          verified: boolean | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code: string
          created_at?: string | null
          email: string
          expires_at: string
          id?: string
          verified?: boolean | null
        }
        Update: {
          attempts?: number
          code?: string
          created_at?: string | null
          email?: string
          expires_at?: string
          id?: string
          verified?: boolean | null
        }
        Relationships: []
      }
      outside_gift_events: {
        Row: {
          coupon_id: string
          created_at: string
          emailed_at: string | null
          id: string
          kind: string
          last_error: string | null
          resend_id: string | null
          skipped_reason: string | null
          source_id: string
        }
        ComputedFields: never
        Insert: {
          coupon_id: string
          created_at?: string
          emailed_at?: string | null
          id?: string
          kind: string
          last_error?: string | null
          resend_id?: string | null
          skipped_reason?: string | null
          source_id: string
        }
        Update: {
          coupon_id?: string
          created_at?: string
          emailed_at?: string | null
          id?: string
          kind?: string
          last_error?: string | null
          resend_id?: string | null
          skipped_reason?: string | null
          source_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "outside_gift_events_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outside_gift_events_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "coupon_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_inquiries: {
        Row: {
          city_state: string | null
          contact_name: string
          created_at: string
          email: string
          families_count: number | null
          id: string
          message: string | null
          org_name: string
          org_type: string
          status: string
        }
        ComputedFields: never
        Insert: {
          city_state?: string | null
          contact_name: string
          created_at?: string
          email: string
          families_count?: number | null
          id?: string
          message?: string | null
          org_name: string
          org_type: string
          status?: string
        }
        Update: {
          city_state?: string | null
          contact_name?: string
          created_at?: string
          email?: string
          families_count?: number | null
          id?: string
          message?: string | null
          org_name?: string
          org_type?: string
          status?: string
        }
        Relationships: []
      }
      partner_rate_limits: {
        Row: {
          created_at: string
          id: number
          ip_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          ip_hash: string
        }
        Update: {
          created_at?: string
          id?: number
          ip_hash?: string
        }
        Relationships: []
      }
      partners: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean | null
          logo_url: string | null
          name: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          logo_url?: string | null
          name: string
          website?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          logo_url?: string | null
          name?: string
          website?: string | null
        }
        Relationships: []
      }
      password_reset_tokens: {
        Row: {
          created_at: string | null
          email: string
          expires_at: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email: string
          expires_at: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          expires_at?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      payment_settings: {
        Row: {
          id: number
          square_enabled: boolean
          stripe_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          square_enabled?: boolean
          stripe_enabled?: boolean
          updated_at?: string
        }
        Update: {
          id?: number
          square_enabled?: boolean
          stripe_enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      profile_notifications: {
        Row: {
          actor_id: string
          created_at: string
          id: string
          kind: string
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          id?: string
          kind: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          id?: string
          kind?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          address: string | null
          avatar_url: string | null
          bio: string | null
          causes: string[]
          city: string | null
          country: string | null
          cover_url: string | null
          created_at: string
          display_name: string | null
          email: string
          full_name: string | null
          id: string
          links: NonNullable<Json>
          phone: string | null
          pinned_fundraisers: string[]
          profile_hidden: boolean
          profile_hidden_reason: string | null
          profile_visibility: string
          restrictions: string[]
          show_location: boolean
          show_supported: boolean
          updated_at: string
          user_id: string
          username: string | null
          username_changed_at: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          avatar_url?: string | null
          bio?: string | null
          causes?: string[]
          city?: string | null
          country?: string | null
          cover_url?: string | null
          created_at?: string
          display_name?: string | null
          email: string
          full_name?: string | null
          id?: string
          links?: NonNullable<Json>
          phone?: string | null
          pinned_fundraisers?: string[]
          profile_hidden?: boolean
          profile_hidden_reason?: string | null
          profile_visibility?: string
          restrictions?: string[]
          show_location?: boolean
          show_supported?: boolean
          updated_at?: string
          user_id: string
          username?: string | null
          username_changed_at?: string | null
        }
        Update: {
          address?: string | null
          avatar_url?: string | null
          bio?: string | null
          causes?: string[]
          city?: string | null
          country?: string | null
          cover_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string
          full_name?: string | null
          id?: string
          links?: NonNullable<Json>
          phone?: string | null
          pinned_fundraisers?: string[]
          profile_hidden?: boolean
          profile_hidden_reason?: string | null
          profile_visibility?: string
          restrictions?: string[]
          show_location?: boolean
          show_supported?: boolean
          updated_at?: string
          user_id?: string
          username?: string | null
          username_changed_at?: string | null
        }
        Relationships: []
      }
      receipt_requests: {
        Row: {
          conversation_id: string | null
          coupon_id: string
          created_at: string
          donation_id: string
          requested_by: string
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          coupon_id: string
          created_at?: string
          donation_id: string
          requested_by: string
        }
        Update: {
          conversation_id?: string | null
          coupon_id?: string
          created_at?: string
          donation_id?: string
          requested_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "receipt_requests_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: true
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipt_requests_donation_id_fkey"
            columns: ["donation_id"]
            isOneToOne: false
            referencedRelation: "donations"
            referencedColumns: ["id"]
          },
        ]
      }
      recipient_applications: {
        Row: {
          admin_notes: string | null
          application_type: string
          assistance_type: string
          campaign_photos: string[] | null
          campaign_title: string | null
          city: string | null
          country: string | null
          created_at: string | null
          email: string
          full_name: string
          funding_goal: number | null
          household_size: number | null
          id: string
          phone: string | null
          photo_url: string | null
          referral_source: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string | null
          story: string
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          application_type: string
          assistance_type: string
          campaign_photos?: string[] | null
          campaign_title?: string | null
          city?: string | null
          country?: string | null
          created_at?: string | null
          email: string
          full_name: string
          funding_goal?: number | null
          household_size?: number | null
          id?: string
          phone?: string | null
          photo_url?: string | null
          referral_source?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string | null
          story: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          admin_notes?: string | null
          application_type?: string
          assistance_type?: string
          campaign_photos?: string[] | null
          campaign_title?: string | null
          city?: string | null
          country?: string | null
          created_at?: string | null
          email?: string
          full_name?: string
          funding_goal?: number | null
          household_size?: number | null
          id?: string
          phone?: string | null
          photo_url?: string | null
          referral_source?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string | null
          story?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      recipient_verifications: {
        Row: {
          admin_notes: string | null
          annual_income: number | null
          documents_url: string | null
          government_id_url: string | null
          household_size: number | null
          id: string
          income_document_url: string | null
          notes: string | null
          organization_contact: string | null
          organization_name: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string | null
          submitted_at: string | null
          user_id: string
          verification_type: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          annual_income?: number | null
          documents_url?: string | null
          government_id_url?: string | null
          household_size?: number | null
          id?: string
          income_document_url?: string | null
          notes?: string | null
          organization_contact?: string | null
          organization_name?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string | null
          submitted_at?: string | null
          user_id: string
          verification_type?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          admin_notes?: string | null
          annual_income?: number | null
          documents_url?: string | null
          government_id_url?: string | null
          household_size?: number | null
          id?: string
          income_document_url?: string | null
          notes?: string | null
          organization_contact?: string | null
          organization_name?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string | null
          submitted_at?: string | null
          user_id?: string
          verification_type?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      recurring_charges: {
        Row: {
          amount_cents: number
          charged_at: string
          created_at: string
          donation_id: string | null
          id: string
          recurring_id: string
          square_invoice_id: string | null
          square_order_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          charged_at?: string
          created_at?: string
          donation_id?: string | null
          id?: string
          recurring_id: string
          square_invoice_id?: string | null
          square_order_id?: string | null
          status?: string
        }
        Update: {
          amount_cents?: number
          charged_at?: string
          created_at?: string
          donation_id?: string | null
          id?: string
          recurring_id?: string
          square_invoice_id?: string | null
          square_order_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_charges_recurring_id_fkey"
            columns: ["recurring_id"]
            isOneToOne: false
            referencedRelation: "recurring_donations"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_donations: {
        Row: {
          brand_allocations: string | null
          brand_name: string | null
          canceled_at: string | null
          charges_count: number
          consent_at: string
          consent_text: string
          created_at: string
          donor_email: string | null
          failure_reason: string | null
          fee_cents: number
          fundraiser_id: string | null
          gift_cents: number
          id: string
          last_charge_at: string | null
          next_charge_on: string | null
          paused_at: string | null
          square_card_id: string | null
          square_customer_id: string | null
          square_plan_variation_id: string | null
          square_subscription_id: string | null
          status: string
          tip_cents: number
          total_charged_cents: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          brand_allocations?: string | null
          brand_name?: string | null
          canceled_at?: string | null
          charges_count?: number
          consent_at?: string
          consent_text: string
          created_at?: string
          donor_email?: string | null
          failure_reason?: string | null
          fee_cents?: number
          fundraiser_id?: string | null
          gift_cents: number
          id?: string
          last_charge_at?: string | null
          next_charge_on?: string | null
          paused_at?: string | null
          square_card_id?: string | null
          square_customer_id?: string | null
          square_plan_variation_id?: string | null
          square_subscription_id?: string | null
          status?: string
          tip_cents?: number
          total_charged_cents?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          brand_allocations?: string | null
          brand_name?: string | null
          canceled_at?: string | null
          charges_count?: number
          consent_at?: string
          consent_text?: string
          created_at?: string
          donor_email?: string | null
          failure_reason?: string | null
          fee_cents?: number
          fundraiser_id?: string | null
          gift_cents?: number
          id?: string
          last_charge_at?: string | null
          next_charge_on?: string | null
          paused_at?: string | null
          square_card_id?: string | null
          square_customer_id?: string | null
          square_plan_variation_id?: string | null
          square_subscription_id?: string | null
          status?: string
          tip_cents?: number
          total_charged_cents?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      redemption_history: {
        Row: {
          coupon_id: string | null
          id: string
          points_earned: number | null
          redeemed_at: string
          savings_amount: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coupon_id?: string | null
          id?: string
          points_earned?: number | null
          redeemed_at?: string
          savings_amount?: number | null
          user_id: string
        }
        Update: {
          coupon_id?: string | null
          id?: string
          points_earned?: number | null
          redeemed_at?: string
          savings_amount?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "redemption_history_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
        ]
      }
      request_rate_limits: {
        Row: {
          bucket: string
          created_at: string
          id: number
          key_hash: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          created_at?: string
          id?: never
          key_hash: string
        }
        Update: {
          bucket?: string
          created_at?: string
          id?: never
          key_hash?: string
        }
        Relationships: []
      }
      saved_cards: {
        Row: {
          brand: string | null
          created_at: string
          exp_month: number | null
          exp_year: number | null
          id: string
          last4: string | null
          square_card_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          created_at?: string
          exp_month?: number | null
          exp_year?: number | null
          id?: string
          last4?: string | null
          square_card_id: string
          user_id: string
        }
        Update: {
          brand?: string | null
          created_at?: string
          exp_month?: number | null
          exp_year?: number | null
          id?: string
          last4?: string | null
          square_card_id?: string
          user_id?: string
        }
        Relationships: []
      }
      security_settings: {
        Row: {
          id: boolean
          require_team_mfa: boolean
          team_mfa_max_age_hours: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          require_team_mfa?: boolean
          team_mfa_max_age_hours?: number
          updated_at?: string
        }
        Update: {
          id?: boolean
          require_team_mfa?: boolean
          team_mfa_max_age_hours?: number
          updated_at?: string
        }
        Relationships: []
      }
      sms_consents: {
        Row: {
          consent_text: string
          consent_version: string
          contact_message_id: string | null
          created_at: string
          email: string | null
          id: string
          ip_hash: string | null
          name: string | null
          page: string | null
          phone: string
          source: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          consent_text: string
          consent_version: string
          contact_message_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          ip_hash?: string | null
          name?: string | null
          page?: string | null
          phone: string
          source: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          consent_text?: string
          consent_version?: string
          contact_message_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          ip_hash?: string | null
          name?: string | null
          page?: string | null
          phone?: string
          source?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sms_consents_contact_message_id_fkey"
            columns: ["contact_message_id"]
            isOneToOne: false
            referencedRelation: "contact_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      team_broadcasts: {
        Row: {
          audience: string
          body: string
          created_at: string
          id: string
          recipients: number
          sent_by: string
          template_id: string | null
        }
        ComputedFields: never
        Insert: {
          audience: string
          body: string
          created_at?: string
          id?: string
          recipients?: number
          sent_by: string
          template_id?: string | null
        }
        Update: {
          audience?: string
          body?: string
          created_at?: string
          id?: string
          recipients?: number
          sent_by?: string
          template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_broadcasts_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "team_message_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      team_message_templates: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          id: string
          last_used_at: string | null
          pinned: boolean
          title: string
          updated_at: string
          use_count: number
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          id?: string
          last_used_at?: string | null
          pinned?: boolean
          title: string
          updated_at?: string
          use_count?: number
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          last_used_at?: string | null
          pinned?: boolean
          title?: string
          updated_at?: string
          use_count?: number
        }
        Relationships: []
      }
      trial_coupons: {
        Row: {
          brand_name: string
          created_at: string
          id: string
          issued_at: string
          label: string
          received_at: string | null
          used_at: string | null
          value: number
        }
        ComputedFields: never
        Insert: {
          brand_name: string
          created_at?: string
          id?: string
          issued_at?: string
          label?: string
          received_at?: string | null
          used_at?: string | null
          value: number
        }
        Update: {
          brand_name?: string
          created_at?: string
          id?: string
          issued_at?: string
          label?: string
          received_at?: string | null
          used_at?: string | null
          value?: number
        }
        Relationships: []
      }
      unsubscribe_requests: {
        Row: {
          created_at: string
          email: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          token?: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          user_id?: string
        }
        Relationships: []
      }
      visitor_consents: {
        Row: {
          consent_status: string
          consent_time: string | null
          created_at: string
          email: string
          email_source: string
          hubspot_contact_id: string | null
          id: string
          last_emailed_at: string | null
          opted_out_at: string | null
          posthog_distinct_id: string | null
          unsubscribe_token: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          consent_status?: string
          consent_time?: string | null
          created_at?: string
          email: string
          email_source: string
          hubspot_contact_id?: string | null
          id?: string
          last_emailed_at?: string | null
          opted_out_at?: string | null
          posthog_distinct_id?: string | null
          unsubscribe_token?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          consent_status?: string
          consent_time?: string | null
          created_at?: string
          email?: string
          email_source?: string
          hubspot_contact_id?: string | null
          id?: string
          last_emailed_at?: string | null
          opted_out_at?: string | null
          posthog_distinct_id?: string | null
          unsubscribe_token?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _admin_fundraiser_in_view: {
        Args: {
          _example: boolean
          _gifts: number
          _goal: number
          _hidden: boolean
          _photo: string
          _position: number
          _raised: number
          _reports: number
          _status: string
          _story: number
          _view: string
          _waiting: number
        }
        Returns: boolean
      }
      _admin_fundraiser_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          beneficiary_type: string
          category: string
          city: string
          coupons_ready: number
          coupons_used: number
          coupons_waiting: number
          created_at: string
          featured_order: number
          gifts: number
          help_categories: string[]
          homepage_hidden: boolean
          homepage_pinned: boolean
          homepage_position: number
          id: string
          is_example: boolean
          last_gift_at: string
          monthly_goal: number
          open_reports: number
          organizer_email: string
          organizer_id: string
          organizer_name: string
          organizer_phone: string
          photo_count: number
          photo_url: string
          preferred_brands: string[]
          raised: number
          state_code: string
          status: string
          story_length: number
          title: string
          unique_slug: string
          updated_at: string
        }[]
      }
      _brand_target: {
        Args: { _brand: string; _donation_id: string }
        Returns: Json
      }
      _card_donation_insert: {
        Args: {
          _anon: boolean
          _code: string
          _discount: string
          _email: string
          _expires: string
          _fundraiser: string
          _name: string
          _note: string
          _photo_path: string
          _pin: string
          _store: string
          _terms: string
          _terms_version: string
          _type: string
          _uid: string
          _url: string
          _value: number
        }
        Returns: string
      }
      _check_code: { Args: { _code: string; _url: string }; Returns: undefined }
      _cred_mask: {
        Args: {
          c: Omit<
            Database["public"]["Tables"]["coupons"]["Row"],
            Database["public"]["Tables"]["coupons"]["ComputedFields"]
          >
        }
        Returns: string
      }
      _donation_impact: { Args: { _donation_id: string }; Returns: Json }
      _gc_apply: { Args: { _delta: number; _uid: string }; Returns: number }
      _give_stock: {
        Args: { _stock: string; _target: string }
        Returns: string
      }
      _impact_token_donation: { Args: { _hash: string }; Returns: string }
      _is_donation_donor: {
        Args: { _donation_id: string; _uid: string }
        Returns: boolean
      }
      _mask_code: { Args: { _c: string }; Returns: string }
      _owner_mark_coupon_used: {
        Args: {
          _category: string
          _coupon_id: string
          _note: string
          _uid: string
        }
        Returns: Json
      }
      _preserve_code: {
        Args: { _cid: string; _reason: string }
        Returns: string
      }
      _set_coupon_source_credit: {
        Args: { _actor: string; _credit: string; _source: string }
        Returns: Json
      }
      _svc_as: { Args: { _actor: string }; Returns: undefined }
      admin_add_outside_coupon: {
        Args: {
          _actor: string
          _anon: boolean
          _brand: string
          _code: string
          _donor_email: string
          _donor_name: string
          _donor_user: string
          _expiry: string
          _fundraiser: string
          _instructions: string
          _pin: string
          _source_label: string
          _stock: string
          _url: string
          _value: number
        }
        Returns: Json
      }
      admin_add_record_note: {
        Args: { _body: string; _key: string; _type: string }
        Returns: string
      }
      admin_add_stock_codes: {
        Args: {
          _batch?: Json
          _brand: string
          _codes: string[]
          _expiry?: string
          _url?: string
          _value: number
        }
        Returns: Json
      }
      admin_analytics: { Args: { _days?: number }; Returns: Json }
      admin_ask_metric: {
        Args: { _from: string; _metric: string; _status?: string; _to: string }
        Returns: Json
      }
      admin_assign_stock_code: {
        Args: { _stock: string; _target: string }
        Returns: string
      }
      admin_auto_task: {
        Args: {
          _id: string
          _key: string
          _link: string
          _priority: string
          _title: string
          _type: string
        }
        Returns: undefined
      }
      admin_card_donation_secret: { Args: { _id: string }; Returns: Json }
      admin_code_usage: {
        Args: {
          _limit?: number
          _offset?: number
          _search?: string
          _state?: string
        }
        Returns: {
          batch_name: string
          code_hint: string
          created_at: string
          donation_id: string
          expiry_date: string
          fundraiser_id: string
          fundraiser_title: string
          given_at: string
          id: string
          redemption_url: string
          state: string
          store_name: string
          total_count: number
          used_at: string
          value: number
        }[]
      }
      admin_conversation_thread: { Args: { _cid: string }; Returns: Json }
      admin_coupon_followups: {
        Args: {
          _limit?: number
          _offset?: number
          _search?: string
          _status?: string
        }
        Returns: Json
      }
      admin_delete_message_template: {
        Args: { _id: string }
        Returns: undefined
      }
      admin_delete_stock_code: { Args: { _id: string }; Returns: undefined }
      admin_edit_stock_code: {
        Args: { _id: string; _patch: Json }
        Returns: undefined
      }
      admin_email_log: {
        Args: {
          _category?: string
          _days?: number
          _from?: string
          _fundraiser?: string
          _limit?: number
          _offset?: number
          _search?: string
          _status?: string
          _to?: string
          _topic?: string
          _user?: string
        }
        Returns: Json
      }
      admin_email_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_email_view: { Args: { _id: string }; Returns: Json }
      admin_fill_from_stock: {
        Args: { _brand: string; _limit?: number; _value: number }
        Returns: {
          coupon_ids: string[]
          fundraiser_id: string
        }[]
      }
      admin_find_people: {
        Args: { _limit?: number; _search: string }
        Returns: Json
      }
      admin_followup_save_persona: {
        Args: {
          _approved: boolean
          _body: string
          _id: string
          _label: string
          _subject: string
        }
        Returns: undefined
      }
      admin_followup_set_ai: { Args: { _on: boolean }; Returns: undefined }
      admin_followup_set_live: { Args: { _on: boolean }; Returns: undefined }
      admin_fundraiser_action: {
        Args: {
          _action: string
          _id: string
          _order?: number
          _reason?: string
        }
        Returns: undefined
      }
      admin_fundraiser_contact: { Args: { _fid: string }; Returns: Json }
      admin_fundraiser_counts: { Args: { _need?: string }; Returns: Json }
      admin_fundraiser_coupons: {
        Args: { _fundraiser_id: string }
        Returns: {
          brand_change_reason: string
          card_exp: string
          code_hint: string
          credential_type: string
          donation_at: string
          donation_id: string
          encrypted: boolean
          group_target: Json
          has_code: boolean
          id: string
          instructions: string
          issued_brand: string
          redemption_url: string
          status: string
          store_name: string
          updated_at: string
          value: number
          value_expires_on: string
        }[]
      }
      admin_fundraiser_list: {
        Args: {
          _dir?: string
          _ids?: string[]
          _limit?: number
          _need?: string
          _offset?: number
          _search?: string
          _sort?: string
          _status?: string
          _view?: string
        }
        Returns: {
          beneficiary_type: string
          category: string
          city: string
          coupons_ready: number
          coupons_used: number
          coupons_waiting: number
          created_at: string
          featured_order: number
          gifts: number
          help_categories: string[]
          homepage_hidden: boolean
          homepage_pinned: boolean
          homepage_position: number
          id: string
          is_example: boolean
          last_gift_at: string
          monthly_goal: number
          open_reports: number
          organizer_email: string
          organizer_id: string
          organizer_name: string
          organizer_phone: string
          photo_count: number
          photo_url: string
          preferred_brands: string[]
          raised: number
          state_code: string
          status: string
          story_length: number
          title: string
          total_count: number
          unique_slug: string
          updated_at: string
        }[]
      }
      admin_hard_delete_fundraiser: {
        Args: { _confirm: string; _id: string }
        Returns: undefined
      }
      admin_hide_receipt: {
        Args: { _hidden?: boolean; _receipt_id: string }
        Returns: undefined
      }
      admin_import_profile_subscribers: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      admin_inventory_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          expired: number
          given: number
          in_stock: number
          returned: number
          store_name: string
          used: number
          value: number
          waiting: number
        }[]
      }
      admin_list_conversations: {
        Args: {
          _limit?: number
          _offset?: number
          _search?: string
          _status?: string
          _user?: string
        }
        Returns: Json
      }
      admin_list_donors: {
        Args: {
          _limit?: number
          _offset?: number
          _search?: string
          _sort?: string
        }
        Returns: {
          any_anonymous: boolean
          display_name: string
          donations_count: number
          donor_id: string
          donor_key: string
          email: string
          first_at: string
          fundraisers_supported: number
          last_at: string
          total: number
          total_count: number
        }[]
      }
      admin_list_profiles: {
        Args: {
          _filter?: string
          _limit?: number
          _offset?: number
          _search?: string
          _uid?: string
        }
        Returns: Json
      }
      admin_list_team: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
          roles: string[]
          user_id: string
        }[]
      }
      admin_list_users: {
        Args: {
          _limit?: number
          _offset?: number
          _role?: string
          _search?: string
        }
        Returns: {
          city: string
          country: string
          created_at: string
          email: string
          full_name: string
          roles: string[]
          total_count: number
          user_id: string
        }[]
      }
      admin_mark_coupon_used: {
        Args: { _id: string; _used: boolean }
        Returns: undefined
      }
      admin_message_templates: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_moderation_action: {
        Args: { _id: string; _kind: string; _status: string }
        Returns: undefined
      }
      admin_moderation_list: {
        Args: {
          _fundraiser?: string
          _kind: string
          _limit?: number
          _offset?: number
          _search?: string
          _status?: string
        }
        Returns: Json
      }
      admin_notification_state: {
        Args: { _ids?: string[]; _mark?: string }
        Returns: Json
      }
      admin_outside_coupons: {
        Args: { _fundraiser_id: string }
        Returns: {
          code_hint: string
          confirmation_count: number
          confirmation_sent_at: string
          created_at: string
          donor_email: string
          donor_name: string
          id: string
          is_anonymous: boolean
          public_credit: string
          revealed_at: string
          source_id: string
          source_label: string
          status: string
          store_name: string
          used_at: string
          value: number
        }[]
      }
      admin_overview_kpis: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_person: { Args: { _uid: string }; Returns: Json }
      admin_personal_view: {
        Args: {
          _id?: string
          _module: string
          _name?: string
          _op: string
          _state?: Json
        }
        Returns: Json
      }
      admin_procurement_groups: {
        Args: Record<PropertyKey, never>
        Returns: {
          n: number
          oldest: string
          store_name: string
          value: number
        }[]
      }
      admin_profile_action: {
        Args: { _action: string; _reason?: string; _uid: string }
        Returns: undefined
      }
      admin_record_history: {
        Args: {
          _key: string
          _kind?: string
          _limit?: number
          _offset?: number
          _type: string
        }
        Returns: Json
      }
      admin_recurring_list: {
        Args: {
          _limit?: number
          _offset?: number
          _search?: string
          _status?: string
        }
        Returns: {
          brand_allocations: string
          brand_name: string
          charges_count: number
          created_at: string
          donor_email: string
          donor_name: string
          failure_reason: string
          fee_cents: number
          fundraiser_id: string
          fundraiser_title: string
          gift_cents: number
          id: string
          last_charge_at: string
          next_charge_on: string
          square_subscription_id: string
          status: string
          tip_cents: number
          total_charged_cents: number
          total_count: number
          user_id: string
        }[]
      }
      admin_remove_conversation: {
        Args: { _cid: string; _reason: string }
        Returns: undefined
      }
      admin_remove_message: {
        Args: { _mid: string; _reason: string }
        Returns: undefined
      }
      admin_resplit_coupons: {
        Args: { _brand: string; _donation_id: string; _values: number[] }
        Returns: number
      }
      admin_restore_conversation: { Args: { _cid: string }; Returns: undefined }
      admin_restore_message: { Args: { _mid: string }; Returns: undefined }
      admin_returned_code_action: {
        Args: { _action: string; _id: string }
        Returns: undefined
      }
      admin_reveal_code: { Args: { _id: string }; Returns: string }
      admin_review_card_donation: {
        Args: {
          _accept: boolean
          _fundraiser: string
          _id: string
          _reason: string
          _to_pool: boolean
          _value: number
        }
        Returns: Json
      }
      admin_save_coupon_group: {
        Args: { _brand: string; _donation_id: string; _items: Json }
        Returns: string[]
      }
      admin_save_coupon_group_v2: {
        Args: {
          _actor: string
          _brand: string
          _donation_id: string
          _items: Json
          _topup?: Json
        }
        Returns: Json
      }
      admin_save_message_template: {
        Args: { _body: string; _id: string; _pinned?: boolean; _title: string }
        Returns: string
      }
      admin_search: {
        Args: { _q: string }
        Returns: {
          id: string
          kind: string
          label: string
          link: string
          sub: string
        }[]
      }
      admin_set_contact_message_status: {
        Args: { _id: string; _status: string }
        Returns: undefined
      }
      admin_set_coupon_code: {
        Args: { _code: string; _coupon_id: string; _redemption_url?: string }
        Returns: Json
      }
      admin_set_coupon_source_credit: {
        Args: { _credit: string; _source: string }
        Returns: Json
      }
      admin_set_homepage_lineup: {
        Args: { _hidden: string[]; _order: string[]; _pinned?: string[] }
        Returns: undefined
      }
      admin_set_restrictions: {
        Args: { _reason: string; _restrictions: string[]; _uid: string }
        Returns: undefined
      }
      admin_set_role: {
        Args: {
          _grant: boolean
          _role: Database["public"]["Enums"]["user_role"]
          _user: string
        }
        Returns: undefined
      }
      admin_source_donors: {
        Args: {
          _fundraiser: string
          _limit?: number
          _offset?: number
          _search?: string
        }
        Returns: Json
      }
      admin_stock_picker: {
        Args: {
          _brand?: string
          _limit?: number
          _offset?: number
          _search?: string
        }
        Returns: Json
      }
      admin_task_comment: {
        Args: { _body: string; _id: string }
        Returns: undefined
      }
      admin_task_save: {
        Args: { _id?: string; _patch?: Json }
        Returns: string
      }
      admin_team_audience: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_team_broadcasts: { Args: { _limit?: number }; Returns: Json }
      admin_team_inbox: {
        Args: {
          _filter?: string
          _limit?: number
          _offset?: number
          _search?: string
        }
        Returns: Json
      }
      admin_team_thread: {
        Args: { _cid: string; _mark_read?: boolean }
        Returns: Json
      }
      admin_team_thread_for: { Args: { _uid: string }; Returns: Json }
      admin_update_fundraiser: {
        Args: { _id: string; _patch: Json }
        Returns: undefined
      }
      admin_update_settings: { Args: { _patch: Json }; Returns: undefined }
      admin_view_conversation: {
        Args: { _cid: string }
        Returns: {
          body: string
          created_at: string
          id: string
          sender_id: string
          status: string
        }[]
      }
      admin_write: {
        Args: { _ids?: string[]; _op: string; _patch?: Json; _table: string }
        Returns: Json
      }
      apply_donation_to_fundraiser: {
        Args: {
          _amount: number
          _donor_email: string
          _donor_id: string
          _fundraiser_id: string
        }
        Returns: undefined
      }
      assert_fundraiser_totals: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      attach_procured_codes: {
        Args: { _brand: string; _codes: string[]; _value: number }
        Returns: number
      }
      can_access_conversation: {
        Args: { _cid: string; _uid: string }
        Returns: boolean
      }
      can_view_coupon_receipts: {
        Args: { _coupon_id: string; _uid: string }
        Returns: boolean
      }
      can_view_coupon_receipts_as_party: {
        Args: { _coupon_id: string; _uid: string }
        Returns: boolean
      }
      claim_account_email: {
        Args: { _by: string; _kind: string; _source: string }
        Returns: boolean
      }
      claim_available_coupon: {
        Args: { _coupon_id: string }
        Returns: undefined
      }
      claim_gold_coins: { Args: Record<PropertyKey, never>; Returns: number }
      cleanup_expired_otps: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_expired_password_reset_tokens: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      confirm_coupon_redemption: {
        Args: { _coupon_id: string }
        Returns: undefined
      }
      coupon_fundraiser: { Args: { _coupon_id: string }; Returns: string }
      credit_gold_coins: { Args: Record<PropertyKey, never>; Returns: Json }
      dispatch_secret_ok: { Args: { _s: string }; Returns: boolean }
      due_account_emails: {
        Args: Record<PropertyKey, never>
        Returns: {
          kind: string
          source_id: string
        }[]
      }
      email_address: { Args: { _s: string }; Returns: string }
      email_log_fundraiser: {
        Args: {
          _fid: string
          _provider: string
          _provider_id: string
          _resend_id: string
        }
        Returns: string
      }
      email_log_upsert: { Args: { _rows: Json }; Returns: number }
      email_status: { Args: { _resend_id: string }; Returns: Json }
      email_topic: {
        Args: { _category: string; _subject: string }
        Returns: string
      }
      following_feed: {
        Args: { _limit?: number; _offset?: number }
        Returns: Json
      }
      followup_reserve: {
        Args: {
          _attempt: string
          _consent: string
          _last_activity: string
          _pages: Json
          _persona: string
          _version: number
        }
        Returns: boolean
      }
      followup_use_nonce: {
        Args: { _email: string; _hash: string; _nonce: string }
        Returns: string
      }
      fundraiser_card: { Args: { _fid: string }; Returns: Json }
      generate_card_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_completed_fundraisers: {
        Args: Record<PropertyKey, never>
        Returns: {
          category: string
          coupons_issued: number
          coupons_redeemed: number
          cover_photo_url: string
          goal: number
          id: string
          raised: number
          title: string
          unique_slug: string
        }[]
      }
      get_coupon_code: { Args: { _coupon_id: string }; Returns: string }
      get_coupon_secret: {
        Args: { _coupon_id: string }
        Returns: {
          code: string
          redemption_url: string
        }[]
      }
      get_donation_impact: { Args: { _donation_id: string }; Returns: Json }
      get_follow_list: {
        Args: {
          _limit?: number
          _offset?: number
          _username: string
          _which: string
        }
        Returns: Json
      }
      get_fundraiser_cards: {
        Args: { _ids: string[] }
        Returns: {
          donations_count: number
          fundraiser_id: string
          latest_donation_at: string
          organizer_name: string
          total_raised: number
        }[]
      }
      get_fundraiser_coupon_trail: {
        Args: { _fundraiser_id: string }
        Returns: {
          converted: number
          coupons_count: number
          redeemed: number
        }[]
      }
      get_fundraiser_coupons_by_store: {
        Args: { _fundraiser_id: string }
        Returns: {
          brand_name: string
          coupons_count: number
          total_value: number
          used_count: number
        }[]
      }
      get_fundraiser_donations: {
        Args: { _fundraiser_id: string; _limit?: number; _order?: string }
        Returns: {
          amount: number
          created_at: string
          display_name: string
          id: string
          is_anonymous: boolean
          message: string
          source: string
        }[]
      }
      get_fundraiser_donor_profiles: {
        Args: { _fundraiser_id: string }
        Returns: {
          avatar_url: string
          donation_id: string
          username: string
        }[]
      }
      get_fundraiser_organizer: {
        Args: { _fundraiser_id: string }
        Returns: {
          city: string
          country: string
          display_name: string
        }[]
      }
      get_fundraiser_team_public: {
        Args: { _fundraiser_id: string }
        Returns: {
          avatar_url: string
          city: string
          country: string
          display_name: string
          role: string
          username: string
        }[]
      }
      get_fundraiser_totals: {
        Args: { _fundraiser_id: string }
        Returns: {
          donations_count: number
          retailers: string[]
          total_raised: number
        }[]
      }
      get_hero_donations: {
        Args: { _limit?: number }
        Returns: {
          amount: number
          display_name: string
          id: string
        }[]
      }
      get_impact_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          active_fundraisers: number
          donations_today: number
          raised_today: number
          total_coupons: number
          total_donations: number
          total_raised: number
        }[]
      }
      get_landing_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      get_my_fundraiser_coupons: {
        Args: { _fundraiser_id: string }
        Returns: {
          can_reveal: boolean
          card_last4: string
          code: string
          credential_type: string
          donation_id: string
          id: string
          issued_brand: string
          receipt_count: number
          redemption_url: string
          revealed_at: string
          status: string
          store_name: string
          used_at: string
          used_category: string
          used_note: string
          value: number
          value_expires_on: string
        }[]
      }
      get_my_fundraiser_donations: {
        Args: { _fundraiser_id: string }
        Returns: Json
      }
      get_my_fundraisers: { Args: Record<PropertyKey, never>; Returns: Json }
      get_profile: { Args: { _username: string }; Returns: Json }
      get_profile_supported: {
        Args: { _limit?: number; _offset?: number; _username: string }
        Returns: Json
      }
      get_proof_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      get_public_donation_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          donations_count: number
          total_raised: number
        }[]
      }
      get_recent_public_donations: {
        Args: { _limit?: number }
        Returns: {
          amount: number
          brand_partner: string
          created_at: string
          display_name: string
          id: string
        }[]
      }
      get_top_donors_week: {
        Args: Record<PropertyKey, never>
        Returns: {
          display_name: string
          donations_count: number
          is_anonymous: boolean
          total: number
        }[]
      }
      has_completed_donation: {
        Args: { _fid: string; _uid: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["user_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin_any: { Args: { _uid: string }; Returns: boolean }
      is_admin_staff: { Args: { _uid: string }; Returns: boolean }
      is_blocked_pair: { Args: { _a: string; _b: string }; Returns: boolean }
      is_example_fundraiser: { Args: { _id: string }; Returns: boolean }
      is_fundraiser_organizer: {
        Args: { _fid: string; _uid: string }
        Returns: boolean
      }
      is_fundraiser_team: {
        Args: { _fid: string; _uid: string }
        Returns: boolean
      }
      like_pattern: { Args: { _q: string }; Returns: string }
      list_available_coupons: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          description: string
          expiry_date: string
          id: string
          status: string
          store_name: string
          title: string
          value: number
        }[]
      }
      log_admin_action: {
        Args: {
          _action: string
          _after: Json
          _before: Json
          _record: string
          _table: string
        }
        Returns: undefined
      }
      mark_profile_notifications_read: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      message_person: { Args: { _uid: string; _viewer: string }; Returns: Json }
      my_blocked_people: { Args: Record<PropertyKey, never>; Returns: Json }
      my_inbox: { Args: Record<PropertyKey, never>; Returns: Json }
      my_profile_notifications: { Args: { _limit?: number }; Returns: Json }
      my_unread_count: { Args: Record<PropertyKey, never>; Returns: number }
      otp_check: { Args: { _code: string; _emails: string[] }; Returns: string }
      owner_reveal_coupon: { Args: { _coupon_id: string }; Returns: Json }
      profile_public_name: {
        Args: { _display: string; _full: string }
        Returns: string
      }
      profile_row: { Args: { _uid: string; _viewer: string }; Returns: Json }
      public_fundraiser_coupons: {
        Args: { _fid: string }
        Returns: {
          batch_id: string | null
          brand_change_reason: string | null
          card_exp: string | null
          card_last4: string | null
          category: string | null
          category_id: string | null
          claimed_at: string | null
          code: string | null
          code_hint: string | null
          code_pin: string | null
          created_at: string
          credential_type: string | null
          credential_version: number
          cvv_purged_at: string | null
          description: string | null
          discount_percent: number | null
          donation_id: string | null
          donor_id: string | null
          expected_value: number | null
          expiry_date: string | null
          has_credential: boolean | null
          id: string
          issued_brand: string | null
          last_procurement_at: string | null
          last_procurement_error: string | null
          min_purchase: number | null
          partner_id: string | null
          procurement_attempts: number
          recipient_instructions: string | null
          redeemed_at: string | null
          redeemed_by: string | null
          redemption_url: string | null
          reserved_at: string | null
          reserved_by: string | null
          returned_at: string | null
          returned_from_coupon_id: string | null
          returned_from_fundraiser_id: string | null
          reveal_reminder_resend_id: string | null
          reveal_reminder_sent_at: string | null
          revealed_at: string | null
          revealed_by: string | null
          secret_cipher: Json | null
          source_id: string | null
          status: Database["public"]["Enums"]["coupon_status"]
          store_name: string
          title: string
          tremendous_order_id: string | null
          tremendous_reward_id: string | null
          updated_at: string
          used_at: string | null
          used_category: string | null
          used_note: string | null
          used_source: string | null
          value: number | null
          value_expires_on: string | null
          void_reason: string | null
          voided_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "coupons"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      public_outside_gifts: {
        Args: { _fid: string }
        Returns: {
          amount: number
          brands: string[]
          created_at: string
          credit: string
          display_name: string
          donor_key: string
          id: string
        }[]
      }
      purge_removed_conversations: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      queue_outside_gift_events: { Args: { _since?: string }; Returns: number }
      rate_limit_take: {
        Args: {
          _bucket: string
          _key_hash: string
          _max: number
          _window_seconds: number
        }
        Returns: boolean
      }
      recompute_fundraiser_totals: {
        Args: { _fundraiser_id: string }
        Returns: undefined
      }
      search_people: {
        Args: { _limit?: number; _offset?: number; _q: string }
        Returns: Json
      }
      set_comment_hidden: {
        Args: { _comment_id: string; _hidden: boolean }
        Returns: undefined
      }
      short_display_name: { Args: { _name: string }; Returns: string }
      submit_card_donation: {
        Args: {
          _anon: boolean
          _code: string
          _discount: string
          _expires: string
          _fundraiser: string
          _note: string
          _photo_path: string
          _pin: string
          _store: string
          _terms: string
          _type: string
          _url: string
          _value: number
        }
        Returns: string
      }
      suggested_people: { Args: { _limit?: number }; Returns: Json }
      svc_admin_log: {
        Args: {
          _action: string
          _actor: string
          _after: Json
          _record: string
          _table: string
        }
        Returns: undefined
      }
      svc_end_user_sessions: { Args: { _uid: string }; Returns: number }
      svc_enqueue_owner_alerts: {
        Args: { _fundraiser_id: string; _ids: string[] }
        Returns: number
      }
      svc_purge_cvv: { Args: Record<PropertyKey, never>; Returns: number }
      svc_set_reaction: {
        Args: { _emoji: string; _mid: string; _uid: string }
        Returns: Json
      }
      svc_team_broadcast: {
        Args: {
          _audience: string
          _body: string
          _sender: string
          _template?: string
        }
        Returns: Json
      }
      svc_team_post: {
        Args: {
          _body: string
          _broadcast?: string
          _conversation?: string
          _delay_minutes?: number
          _fundraiser?: string
          _member?: string
          _notify?: boolean
          _sender: string
        }
        Returns: Json
      }
      svc_use_message_template: { Args: { _id: string }; Returns: undefined }
      team_audience: {
        Args: { _audience: string }
        Returns: {
          user_id: string
        }[]
      }
      team_inbox_id: { Args: Record<PropertyKey, never>; Returns: string }
      team_message_from_team: {
        Args: { _fid: string; _member: string; _sender: string }
        Returns: boolean
      }
      team_mfa_required: { Args: Record<PropertyKey, never>; Returns: boolean }
      team_session_ok: { Args: { _uid: string }; Returns: boolean }
      team_thread_fundraiser: { Args: { _uid: string }; Returns: string }
      username_available: { Args: { _username: string }; Returns: boolean }
      withdraw_card_donation: { Args: { _id: string }; Returns: undefined }
    }
    Enums: {
      app_role: "admin" | "donor" | "recipient"
      coupon_status:
        | "available"
        | "reserved"
        | "redeemed"
        | "expired"
        | "pending_procurement"
        | "claimed"
        | "procurement_failed"
        | "in_stock"
        | "returned"
        | "void"
      user_role: "recipient" | "donor" | "admin" | "staff" | "viewer"
      verification_status: "pending" | "approved" | "rejected"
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
      app_role: ["admin", "donor", "recipient"],
      coupon_status: [
        "available",
        "reserved",
        "redeemed",
        "expired",
        "pending_procurement",
        "claimed",
        "procurement_failed",
        "in_stock",
        "returned",
        "void",
      ],
      user_role: ["recipient", "donor", "admin", "staff", "viewer"],
      verification_status: ["pending", "approved", "rejected"],
    },
  },
} as const
