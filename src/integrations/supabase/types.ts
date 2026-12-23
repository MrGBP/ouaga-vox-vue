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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: Json | null
          entity: string
          entity_id: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          entity: string
          entity_id?: string | null
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          entity?: string
          entity_id?: string | null
          id?: string
        }
        Relationships: []
      }
      blocked_dates: {
        Row: {
          created_at: string
          date_from: string
          date_to: string
          id: string
          note: string | null
          owner_id: string
          property_id: string
          reason: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_from: string
          date_to: string
          id?: string
          note?: string | null
          owner_id: string
          property_id: string
          reason?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          date_from?: string
          date_to?: string
          id?: string
          note?: string | null
          owner_id?: string
          property_id?: string
          reason?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocked_dates_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_requests: {
        Row: {
          created_at: string
          email: string | null
          handled_by: string | null
          id: string
          message: string
          name: string
          phone: string
          property_ref: string | null
          status: string
          subject: string
          ticket_number: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          handled_by?: string | null
          id?: string
          message: string
          name: string
          phone: string
          property_ref?: string | null
          status?: string
          subject: string
          ticket_number: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          handled_by?: string | null
          id?: string
          message?: string
          name?: string
          phone?: string
          property_ref?: string | null
          status?: string
          subject?: string
          ticket_number?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      country_configs: {
        Row: {
          code: string
          commission_rate: number
          created_at: string
          currency: string
          currency_symbol: string
          enabled: boolean
          flag_emoji: string
          id: string
          language: string
          name: string
          support_email: string | null
          support_whatsapp: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          commission_rate?: number
          created_at?: string
          currency?: string
          currency_symbol?: string
          enabled?: boolean
          flag_emoji?: string
          id?: string
          language?: string
          name: string
          support_email?: string | null
          support_whatsapp?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          commission_rate?: number
          created_at?: string
          currency?: string
          currency_symbol?: string
          enabled?: boolean
          flag_emoji?: string
          id?: string
          language?: string
          name?: string
          support_email?: string | null
          support_whatsapp?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      custom_property_types: {
        Row: {
          admin_note: string | null
          approved_key: string | null
          created_at: string
          description: string | null
          id: string
          label: string
          status: string
          suggested_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          approved_key?: string | null
          created_at?: string
          description?: string | null
          id?: string
          label: string
          status?: string
          suggested_by?: string | null
          updated_at?: string
        }
        Update: {
          admin_note?: string | null
          approved_key?: string | null
          created_at?: string
          description?: string | null
          id?: string
          label?: string
          status?: string
          suggested_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          id: string
          property_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          property_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          property_id?: string
          user_id?: string
        }
        Relationships: []
      }
      host_profiles: {
        Row: {
          created_at: string
          default_check_in: string
          default_check_out: string
          default_min_nights: number
          hourly_enabled: boolean
          house_rules: string | null
          momo_number: string | null
          momo_operator: string | null
          quality: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_check_in?: string
          default_check_out?: string
          default_min_nights?: number
          hourly_enabled?: boolean
          house_rules?: string | null
          momo_number?: string | null
          momo_operator?: string | null
          quality?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          default_check_in?: string
          default_check_out?: string
          default_min_nights?: number
          hourly_enabled?: boolean
          house_rules?: string | null
          momo_number?: string | null
          momo_operator?: string | null
          quality?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      locations: {
        Row: {
          active: boolean
          arrondissement: number | null
          city: string
          city_short_name: string
          commune: string | null
          country_code: string
          country_name: string
          created_at: string
          id: string
          lat: number | null
          lng: number | null
          quartier: string
          quartier_short_name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          arrondissement?: number | null
          city: string
          city_short_name?: string
          commune?: string | null
          country_code: string
          country_name: string
          created_at?: string
          id?: string
          lat?: number | null
          lng?: number | null
          quartier: string
          quartier_short_name?: string
        }
        Update: {
          active?: boolean
          arrondissement?: number | null
          city?: string
          city_short_name?: string
          commune?: string | null
          country_code?: string
          country_name?: string
          created_at?: string
          id?: string
          lat?: number | null
          lng?: number | null
          quartier?: string
          quartier_short_name?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string
          created_at: string
          id: string
          property_id: string | null
          read_by_admin: boolean
          read_by_client: boolean
          read_by_owner: boolean
          reply_to_id: string | null
          reservation_id: string | null
          sender_id: string | null
          sender_name: string
          sender_role: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          property_id?: string | null
          read_by_admin?: boolean
          read_by_client?: boolean
          read_by_owner?: boolean
          reply_to_id?: string | null
          reservation_id?: string | null
          sender_id?: string | null
          sender_name: string
          sender_role?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          property_id?: string | null
          read_by_admin?: boolean
          read_by_client?: boolean
          read_by_owner?: boolean
          reply_to_id?: string | null
          reservation_id?: string | null
          sender_id?: string | null
          sender_name?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_deliveries: {
        Row: {
          attempts: number
          channel: string
          created_at: string
          detail: string | null
          id: string
          notification_id: string
          simulated: boolean
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          channel: string
          created_at?: string
          detail?: string | null
          id?: string
          notification_id: string
          simulated?: boolean
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          channel?: string
          created_at?: string
          detail?: string | null
          id?: string
          notification_id?: string
          simulated?: boolean
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_deliveries_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          category: string
          channel: string
          created_at: string
          data: Json | null
          delivery_status: string
          entity_id: string | null
          entity_type: string | null
          id: string
          link: string | null
          priority: string
          read: boolean
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          category?: string
          channel?: string
          created_at?: string
          data?: Json | null
          delivery_status?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          link?: string | null
          priority?: string
          read?: boolean
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string
          category?: string
          channel?: string
          created_at?: string
          data?: Json | null
          delivery_status?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          link?: string | null
          priority?: string
          read?: boolean
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          authorized_at: string | null
          created_at: string
          currency: string
          funds_received_at: string | null
          id: string
          mode: string
          operator: string
          otp_attempts: number
          payer_phone: string
          property_id: string
          receiver_number: string
          refund_amount: number | null
          refund_details: Json | null
          refunded_at: string | null
          reservation_id: string
          status: string
          transaction_ref: string
          unit_id: string | null
          updated_at: string
          user_id: string
          validated_at: string | null
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          authorized_at?: string | null
          created_at?: string
          currency?: string
          funds_received_at?: string | null
          id?: string
          mode?: string
          operator: string
          otp_attempts?: number
          payer_phone: string
          property_id: string
          receiver_number: string
          refund_amount?: number | null
          refund_details?: Json | null
          refunded_at?: string | null
          reservation_id: string
          status?: string
          transaction_ref: string
          unit_id?: string | null
          updated_at?: string
          user_id: string
          validated_at?: string | null
          verified_at?: string | null
        }
        Update: {
          amount?: number
          authorized_at?: string | null
          created_at?: string
          currency?: string
          funds_received_at?: string | null
          id?: string
          mode?: string
          operator?: string
          otp_attempts?: number
          payer_phone?: string
          property_id?: string
          receiver_number?: string
          refund_amount?: number | null
          refund_details?: Json | null
          refunded_at?: string | null
          reservation_id?: string
          status?: string
          transaction_ref?: string
          unit_id?: string | null
          updated_at?: string
          user_id?: string
          validated_at?: string | null
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "public_reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      pois: {
        Row: {
          created_at: string
          distance_m: number | null
          id: string
          latitude: number
          longitude: number
          name: string
          property_id: string | null
          quartier: string
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          distance_m?: number | null
          id?: string
          latitude: number
          longitude: number
          name: string
          property_id?: string | null
          quartier: string
          type: string
        }
        Update: {
          created_at?: string
          distance_m?: number | null
          id?: string
          latitude?: number
          longitude?: number
          name?: string
          property_id?: string | null
          quartier?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "pois_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      properties: {
        Row: {
          accessibility_rating: number | null
          address: string
          admin_status: Database["public"]["Enums"]["property_admin_status"]
          agent_name: string | null
          agent_phone: string | null
          agent_photo: string | null
          available: boolean | null
          bathrooms: number | null
          bedrooms: number | null
          city: string | null
          comfort_rating: number | null
          correction_round: number
          country_code: string
          created_at: string
          description: string | null
          favorite_count: number
          features: NonNullable<Json>
          furnished: boolean | null
          id: string
          images: string[] | null
          is_official: boolean
          last_correction_at: string | null
          last_correction_note: string | null
          latitude: number
          listed: boolean
          longitude: number
          monthly_discount_pct: number
          owner_id: string | null
          owner_updated_at: string | null
          parent_id: string | null
          price: number
          published_at: string | null
          quartier: string
          ref_code: string | null
          rental_mode: string
          reviewed_at: string | null
          reviewed_by: string | null
          security_rating: number | null
          status: string | null
          surface_area: number | null
          title: string
          type: string
          updated_at: string
          video_url: string | null
          view_count: number
          virtual_tour_url: string | null
          whatsapp_phone: string | null
          year_built: number | null
        }
        ComputedFields: never
        Insert: {
          accessibility_rating?: number | null
          address: string
          admin_status?: Database["public"]["Enums"]["property_admin_status"]
          agent_name?: string | null
          agent_phone?: string | null
          agent_photo?: string | null
          available?: boolean | null
          bathrooms?: number | null
          bedrooms?: number | null
          city?: string | null
          comfort_rating?: number | null
          correction_round?: number
          country_code?: string
          created_at?: string
          description?: string | null
          favorite_count?: number
          features?: NonNullable<Json>
          furnished?: boolean | null
          id?: string
          images?: string[] | null
          is_official?: boolean
          last_correction_at?: string | null
          last_correction_note?: string | null
          latitude: number
          listed?: boolean
          longitude: number
          monthly_discount_pct?: number
          owner_id?: string | null
          owner_updated_at?: string | null
          parent_id?: string | null
          price: number
          published_at?: string | null
          quartier: string
          ref_code?: string | null
          rental_mode?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          security_rating?: number | null
          status?: string | null
          surface_area?: number | null
          title: string
          type: string
          updated_at?: string
          video_url?: string | null
          view_count?: number
          virtual_tour_url?: string | null
          whatsapp_phone?: string | null
          year_built?: number | null
        }
        Update: {
          accessibility_rating?: number | null
          address?: string
          admin_status?: Database["public"]["Enums"]["property_admin_status"]
          agent_name?: string | null
          agent_phone?: string | null
          agent_photo?: string | null
          available?: boolean | null
          bathrooms?: number | null
          bedrooms?: number | null
          city?: string | null
          comfort_rating?: number | null
          correction_round?: number
          country_code?: string
          created_at?: string
          description?: string | null
          favorite_count?: number
          features?: NonNullable<Json>
          furnished?: boolean | null
          id?: string
          images?: string[] | null
          is_official?: boolean
          last_correction_at?: string | null
          last_correction_note?: string | null
          latitude?: number
          listed?: boolean
          longitude?: number
          monthly_discount_pct?: number
          owner_id?: string | null
          owner_updated_at?: string | null
          parent_id?: string | null
          price?: number
          published_at?: string | null
          quartier?: string
          ref_code?: string | null
          rental_mode?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          security_rating?: number | null
          status?: string | null
          surface_area?: number | null
          title?: string
          type?: string
          updated_at?: string
          video_url?: string | null
          view_count?: number
          virtual_tour_url?: string | null
          whatsapp_phone?: string | null
          year_built?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "properties_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      property_calendar_rules: {
        Row: {
          buffer_nights: number
          check_in_time: string
          check_out_time: string
          cleaning_minutes: number
          custom_rules: boolean
          early_late_policy: string | null
          house_rules: string | null
          min_nights: number
          property_id: string
          same_day_turnover: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          buffer_nights?: number
          check_in_time?: string
          check_out_time?: string
          cleaning_minutes?: number
          custom_rules?: boolean
          early_late_policy?: string | null
          house_rules?: string | null
          min_nights?: number
          property_id: string
          same_day_turnover?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          buffer_nights?: number
          check_in_time?: string
          check_out_time?: string
          cleaning_minutes?: number
          custom_rules?: boolean
          early_late_policy?: string | null
          house_rules?: string | null
          min_nights?: number
          property_id?: string
          same_day_turnover?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "property_calendar_rules_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: true
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      property_duplicate_alerts: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          duplicate_of: string
          id: string
          property_id: string
          reasons: string[]
          removed_property_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          duplicate_of: string
          id?: string
          property_id: string
          reasons?: string[]
          removed_property_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          duplicate_of?: string
          id?: string
          property_id?: string
          reasons?: string[]
          removed_property_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "property_duplicate_alerts_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "property_duplicate_alerts_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      property_hourly_packages: {
        Row: {
          active: boolean
          created_at: string
          hours: number
          id: string
          price: number
          property_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          hours: number
          id?: string
          price: number
          property_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          hours?: number
          id?: string
          price?: number
          property_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "property_hourly_packages_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      property_media: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["media_kind"]
          position: number
          property_id: string
          storage_path: string | null
          url: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["media_kind"]
          position?: number
          property_id: string
          storage_path?: string | null
          url: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["media_kind"]
          position?: number
          property_id?: string
          storage_path?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "property_media_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      property_owner_contacts: {
        Row: {
          created_at: string
          owner_name: string | null
          phone: string | null
          property_id: string
          updated_at: string
          updated_by: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          owner_name?: string | null
          phone?: string | null
          property_id: string
          updated_at?: string
          updated_by?: string | null
          whatsapp?: string | null
        }
        Update: {
          created_at?: string
          owner_name?: string | null
          phone?: string | null
          property_id?: string
          updated_at?: string
          updated_by?: string | null
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "property_owner_contacts_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: true
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      property_price_rules: {
        Row: {
          created_at: string
          created_by: string | null
          date_from: string
          date_to: string
          discount_pct: number | null
          id: string
          kind: string
          label: string | null
          price_per_night: number | null
          property_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          date_from: string
          date_to: string
          discount_pct?: number | null
          id?: string
          kind?: string
          label?: string | null
          price_per_night?: number | null
          property_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          date_from?: string
          date_to?: string
          discount_pct?: number | null
          id?: string
          kind?: string
          label?: string | null
          price_per_night?: number | null
          property_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "property_price_rules_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      property_review_history: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          next_status: string
          note: string | null
          previous_status: string | null
          property_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          next_status: string
          note?: string | null
          previous_status?: string | null
          property_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          next_status?: string
          note?: string | null
          previous_status?: string | null
          property_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "property_review_history_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      public_reservations: {
        Row: {
          arrival_reminder_at: string | null
          check_in: string
          check_out: string
          confirmation_number: string
          created_at: string
          guests_count: number
          hold_expires_at: string | null
          id: string
          message: string | null
          nights: number
          occupant_name: string | null
          occupant_phone: string | null
          occupant_relation: string | null
          occupant_updated_at: string | null
          owner_decision_at: string | null
          owner_reminder_at: string | null
          owner_respond_by: string | null
          price_per_night: number
          price_snapshot: Json | null
          property_id: string
          property_quartier: string
          property_title: string
          refusal_reason: string | null
          status: string
          total_price: number
          updated_at: string
          user_email: string
          user_id: string | null
          user_name: string
          user_phone: string
        }
        ComputedFields: never
        Insert: {
          arrival_reminder_at?: string | null
          check_in: string
          check_out: string
          confirmation_number?: string
          created_at?: string
          guests_count?: number
          hold_expires_at?: string | null
          id?: string
          message?: string | null
          nights: number
          occupant_name?: string | null
          occupant_phone?: string | null
          occupant_relation?: string | null
          occupant_updated_at?: string | null
          owner_decision_at?: string | null
          owner_reminder_at?: string | null
          owner_respond_by?: string | null
          price_per_night: number
          price_snapshot?: Json | null
          property_id: string
          property_quartier: string
          property_title: string
          refusal_reason?: string | null
          status?: string
          total_price: number
          updated_at?: string
          user_email: string
          user_id?: string | null
          user_name: string
          user_phone: string
        }
        Update: {
          arrival_reminder_at?: string | null
          check_in?: string
          check_out?: string
          confirmation_number?: string
          created_at?: string
          guests_count?: number
          hold_expires_at?: string | null
          id?: string
          message?: string | null
          nights?: number
          occupant_name?: string | null
          occupant_phone?: string | null
          occupant_relation?: string | null
          occupant_updated_at?: string | null
          owner_decision_at?: string | null
          owner_reminder_at?: string | null
          owner_respond_by?: string | null
          price_per_night?: number
          price_snapshot?: Json | null
          property_id?: string
          property_quartier?: string
          property_title?: string
          refusal_reason?: string | null
          status?: string
          total_price?: number
          updated_at?: string
          user_email?: string
          user_id?: string | null
          user_name?: string
          user_phone?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      quartiers: {
        Row: {
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          latitude: number
          longitude: number
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          latitude: number
          longitude: number
          name: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          latitude?: number
          longitude?: number
          name?: string
        }
        Relationships: []
      }
      receipts: {
        Row: {
          content: NonNullable<Json>
          correction_reason: string | null
          id: string
          issued_at: string
          issued_by: string | null
          kind: string
          mode: string
          payment_id: string | null
          property_id: string
          receipt_number: string
          reservation_id: string
          supersedes_id: string | null
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          correction_reason?: string | null
          id?: string
          issued_at?: string
          issued_by?: string | null
          kind: string
          mode?: string
          payment_id?: string | null
          property_id: string
          receipt_number: string
          reservation_id: string
          supersedes_id?: string | null
          user_id: string
          version?: number
        }
        Update: {
          content?: NonNullable<Json>
          correction_reason?: string | null
          id?: string
          issued_at?: string
          issued_by?: string | null
          kind?: string
          mode?: string
          payment_id?: string | null
          property_id?: string
          receipt_number?: string
          reservation_id?: string
          supersedes_id?: string | null
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "receipts_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipts_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "public_reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipts_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "receipts"
            referencedColumns: ["id"]
          },
        ]
      }
      reservations: {
        Row: {
          admin_notes: string | null
          confirmation_number: string | null
          contact_email: string | null
          contact_name: string
          contact_phone: string
          created_at: string
          end_date: string | null
          guests_count: number
          id: string
          kind: Database["public"]["Enums"]["reservation_kind"]
          message: string | null
          property_id: string
          start_date: string | null
          status: Database["public"]["Enums"]["reservation_status"]
          total_price: number | null
          updated_at: string
          user_id: string | null
          visit_at: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          confirmation_number?: string | null
          contact_email?: string | null
          contact_name: string
          contact_phone: string
          created_at?: string
          end_date?: string | null
          guests_count?: number
          id?: string
          kind?: Database["public"]["Enums"]["reservation_kind"]
          message?: string | null
          property_id: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["reservation_status"]
          total_price?: number | null
          updated_at?: string
          user_id?: string | null
          visit_at?: string | null
        }
        Update: {
          admin_notes?: string | null
          confirmation_number?: string | null
          contact_email?: string | null
          contact_name?: string
          contact_phone?: string
          created_at?: string
          end_date?: string | null
          guests_count?: number
          id?: string
          kind?: Database["public"]["Enums"]["reservation_kind"]
          message?: string | null
          property_id?: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["reservation_status"]
          total_price?: number | null
          updated_at?: string
          user_id?: string | null
          visit_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reservations_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_searches: {
        Row: {
          alert_enabled: boolean
          created_at: string
          filters: NonNullable<Json>
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_enabled?: boolean
          created_at?: string
          filters?: NonNullable<Json>
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          alert_enabled?: boolean
          created_at?: string
          filters?: NonNullable<Json>
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      site_info: {
        Row: {
          data: NonNullable<Json>
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      site_page_versions: {
        Row: {
          content: string
          id: string
          saved_at: string
          saved_by: string | null
          slug: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          content: string
          id?: string
          saved_at: string
          saved_by?: string | null
          slug: string
          status: string
          title: string
        }
        Update: {
          content?: string
          id?: string
          saved_at?: string
          saved_by?: string | null
          slug?: string
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_page_versions_slug_fkey"
            columns: ["slug"]
            isOneToOne: false
            referencedRelation: "site_pages"
            referencedColumns: ["slug"]
          },
        ]
      }
      site_pages: {
        Row: {
          content: string
          footer_group: string
          slug: string
          sort_order: number
          status: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string
          footer_group: string
          slug: string
          sort_order?: number
          status?: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          content?: string
          footer_group?: string
          slug?: string
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      staff_access: {
        Row: {
          created_at: string
          created_by: string | null
          email: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          email: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string
          role?: Database["public"]["Enums"]["app_role"]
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
          role?: Database["public"]["Enums"]["app_role"]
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      activate_owner_role: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      admin_set_host_hourly: {
        Args: { _enabled: boolean; _user: string }
        Returns: undefined
      }
      available_property_ids: {
        Args: { _check_in: string; _check_out: string }
        Returns: string[]
      }
      cancel_my_reservation: { Args: { _id: string }; Returns: undefined }
      cancellation_quote: { Args: { _id: string }; Returns: Json }
      check_availability: {
        Args: {
          _check_in: string
          _check_out: string
          _ignore?: string
          _property_id: string
        }
        Returns: boolean
      }
      confirm_simulated_payment: {
        Args: { _otp: string; _payment_id: string }
        Returns: Json
      }
      create_hourly_hold: {
        Args: {
          _arrival: string
          _day: string
          _message?: string
          _name: string
          _package_id: string
          _phone: string
        }
        Returns: {
          arrival_reminder_at: string | null
          check_in: string
          check_out: string
          confirmation_number: string
          created_at: string
          guests_count: number
          hold_expires_at: string | null
          id: string
          message: string | null
          nights: number
          occupant_name: string | null
          occupant_phone: string | null
          occupant_relation: string | null
          occupant_updated_at: string | null
          owner_decision_at: string | null
          owner_reminder_at: string | null
          owner_respond_by: string | null
          price_per_night: number
          price_snapshot: Json | null
          property_id: string
          property_quartier: string
          property_title: string
          refusal_reason: string | null
          status: string
          total_price: number
          updated_at: string
          user_email: string
          user_id: string | null
          user_name: string
          user_phone: string
        }
        SetofOptions: {
          from: "*"
          to: "public_reservations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_reservation_hold: {
        Args: {
          _check_in: string
          _check_out: string
          _guests: number
          _message?: string
          _name: string
          _phone: string
          _property_id: string
        }
        Returns: {
          arrival_reminder_at: string | null
          check_in: string
          check_out: string
          confirmation_number: string
          created_at: string
          guests_count: number
          hold_expires_at: string | null
          id: string
          message: string | null
          nights: number
          occupant_name: string | null
          occupant_phone: string | null
          occupant_relation: string | null
          occupant_updated_at: string | null
          owner_decision_at: string | null
          owner_reminder_at: string | null
          owner_respond_by: string | null
          price_per_night: number
          price_snapshot: Json | null
          property_id: string
          property_quartier: string
          property_title: string
          refusal_reason: string | null
          status: string
          total_price: number
          updated_at: string
          user_email: string
          user_id: string | null
          user_name: string
          user_phone: string
        }
        SetofOptions: {
          from: "*"
          to: "public_reservations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      emit_notification: {
        Args: {
          _body: string
          _category: string
          _channels?: string[]
          _data?: Json
          _entity_id?: string
          _entity_type?: string
          _link?: string
          _priority?: string
          _title: string
          _type: string
          _user: string
        }
        Returns: string
      }
      ensure_user_profile: {
        Args: { _full_name?: string; _phone?: string }
        Returns: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      expire_stale_reservations: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_calendar_occupancy: {
        Args: { _property_id: string }
        Returns: {
          date_from: string
          date_to: string
          source_id: string
          state: string
        }[]
      }
      get_country_support: {
        Args: { _code: string }
        Returns: {
          support_email: string
          support_whatsapp: string
        }[]
      }
      get_dashboard_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      get_hourly_packages: {
        Args: { _property_id: string }
        Returns: {
          hours: number
          id: string
          price: number
        }[]
      }
      get_reserved_dates: {
        Args: { _property_id: string }
        Returns: {
          check_in: string
          check_out: string
        }[]
      }
      get_stay_rules: {
        Args: { _property_id: string }
        Returns: {
          check_in_time: string
          check_out_time: string
          custom: boolean
          house_rules: string
          min_nights: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_property_view: {
        Args: { _property_id: string }
        Returns: undefined
      }
      initiate_simulated_payment: {
        Args: { _operator: string; _phone: string; _reservation_id: string }
        Returns: {
          amount: number
          authorized_at: string | null
          created_at: string
          currency: string
          funds_received_at: string | null
          id: string
          mode: string
          operator: string
          otp_attempts: number
          payer_phone: string
          property_id: string
          receiver_number: string
          refund_amount: number | null
          refund_details: Json | null
          refunded_at: string | null
          reservation_id: string
          status: string
          transaction_ref: string
          unit_id: string | null
          updated_at: string
          user_id: string
          validated_at: string | null
          verified_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      is_any_admin: { Args: { _user_id: string }; Returns: boolean }
      is_property_owner: {
        Args: { _property_id: string; _user_id: string }
        Returns: boolean
      }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      issue_receipt: {
        Args: {
          _kind: string
          _reason?: string
          _reservation_id: string
          _supersedes?: string
        }
        Returns: string
      }
      list_country_configs_public: {
        Args: Record<PropertyKey, never>
        Returns: {
          code: string
          commission_rate: number
          currency: string
          currency_symbol: string
          enabled: boolean
          flag_emoji: string
          id: string
          language: string
          name: string
        }[]
      }
      mark_all_notifications_read: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      mark_conversation_read: {
        Args: { _property_id?: string; _reservation_id?: string }
        Returns: undefined
      }
      notify_admins: {
        Args: {
          _body: string
          _category: string
          _data?: Json
          _entity_id?: string
          _entity_type?: string
          _link?: string
          _priority?: string
          _title: string
          _type: string
        }
        Returns: undefined
      }
      owner_decide_reservation: {
        Args: { _accept: boolean; _id: string; _reason?: string }
        Returns: {
          arrival_reminder_at: string | null
          check_in: string
          check_out: string
          confirmation_number: string
          created_at: string
          guests_count: number
          hold_expires_at: string | null
          id: string
          message: string | null
          nights: number
          occupant_name: string | null
          occupant_phone: string | null
          occupant_relation: string | null
          occupant_updated_at: string | null
          owner_decision_at: string | null
          owner_reminder_at: string | null
          owner_respond_by: string | null
          price_per_night: number
          price_snapshot: Json | null
          property_id: string
          property_quartier: string
          property_title: string
          refusal_reason: string | null
          status: string
          total_price: number
          updated_at: string
          user_email: string
          user_id: string | null
          user_name: string
          user_phone: string
        }
        SetofOptions: {
          from: "*"
          to: "public_reservations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      owner_unread_message_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      payment_operators: { Args: Record<PropertyKey, never>; Returns: Json }
      quote_stay: {
        Args: { _check_in: string; _check_out: string; _property_id: string }
        Returns: Json
      }
      reissue_receipt: {
        Args: { _reason: string; _receipt_id: string }
        Returns: string
      }
      reservation_is_active: {
        Args: { _hold: string; _status: string }
        Returns: boolean
      }
      review_listing_version: {
        Args: {
          _decision: string
          _expected_updated_at: string
          _id: string
          _note: string
        }
        Returns: undefined
      }
      set_reservation_occupant: {
        Args: { _id: string; _name: string; _phone: string; _relation?: string }
        Returns: undefined
      }
      setting_value: { Args: { _default: Json; _key: string }; Returns: Json }
      staff_resolve_duplicate: {
        Args: {
          _alert: string
          _decision: string
          _note?: string
          _remove?: string
        }
        Returns: undefined
      }
      staff_review_property: {
        Args: { _decision: string; _id: string; _note?: string }
        Returns: undefined
      }
      submit_contact_request: {
        Args: {
          _email: string
          _message: string
          _name: string
          _phone: string
          _property_ref: string
          _subject: string
          _website?: string
        }
        Returns: string
      }
      suggest_alternatives: {
        Args: {
          _check_in: string
          _check_out: string
          _limit?: number
          _property_id: string
        }
        Returns: {
          city: string
          id: string
          image: string
          price: number
          quartier: string
          title: string
        }[]
      }
      sync_property_images_from_media: {
        Args: { _property_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user" | "owner" | "admin_readonly" | "agent"
      media_kind: "image" | "video" | "video_360"
      property_admin_status:
        | "pending"
        | "reviewing"
        | "corrections"
        | "published"
        | "rented"
        | "inactive"
        | "rejected"
        | "paused"
      reservation_kind: "visit" | "booking" | "rental_request"
      reservation_status: "pending" | "confirmed" | "completed" | "cancelled"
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
      app_role: ["admin", "user", "owner", "admin_readonly", "agent"],
      media_kind: ["image", "video", "video_360"],
      property_admin_status: [
        "pending",
        "reviewing",
        "corrections",
        "published",
        "rented",
        "inactive",
        "rejected",
        "paused",
      ],
      reservation_kind: ["visit", "booking", "rental_request"],
      reservation_status: ["pending", "confirmed", "completed", "cancelled"],
    },
  },
} as const
