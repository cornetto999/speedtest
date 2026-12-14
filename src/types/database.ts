import type { TestResult, TestServer, StabilityReport } from "./speed-test";
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];
export interface UserSettings {
  id: string;
  user_id: string;
  preferred_theme: "dark" | "light" | "system";
  default_test_server: string | null;
  save_history: boolean;
  share_anonymous_results: boolean;
  isp_label: string | null;
  region_label: string | null;
  city_label: string | null;
  connection_label: string | null;
  created_at: string;
  updated_at: string;
}
export interface Profile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}
export interface CommunityGroup {
  isp: string;
  region: string;
  city: string;
  connection: string;
  week: string;
  tests: number;
  participants: number;
  download: number;
  upload: number;
  latency: number;
  health: number;
}
type Table<T> = {
  Row: { [K in keyof T]: T[K] };
  Insert: { [K in keyof T]?: T[K] };
  Update: { [K in keyof T]?: T[K] };
  Relationships: [];
};
export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile>;
      speed_test_results: Table<
        TestResult & { user_id: string; community_consent: boolean }
      >;
      test_servers: Table<TestServer & { created_at: string }>;
      user_settings: Table<UserSettings>;
      network_stability_results: Table<
        StabilityReport & { id: string; user_id: string; created_at: string }
      >;
    };
    Views: Record<string, never>;
    Functions: {
      save_speed_result: { Args: { payload: Json }; Returns: string };
      save_stability_result: { Args: { payload: Json }; Returns: string };
      community_statistics: {
        Args: Record<string, never>;
        Returns: CommunityGroup[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
