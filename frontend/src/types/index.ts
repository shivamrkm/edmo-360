export type UserRole = "marketing" | "admissions_advisor";

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  created_at: string;
}

export interface Brief {
  id: string;
  user_id: string;
  event_type: string;
  program: string;
  title: string;
  event_date: string;
  audience: string;
  registration_goal: number;
  paid_budget: number;
  created_at: string;
}

export interface BriefCreate {
  event_type: string;
  program: string;
  title: string;
  event_date: string;
  audience: string;
  registration_goal: number;
  paid_budget: number;
}

export type CampaignStatus =
  | "recommendations_pending"
  | "recommendations_ready"
  | "recommendations_approved"
  | "drafts_generating"
  | "drafts_ready"
  | "launched";

export type AssetType = "ad_copy" | "landing_page" | "registration_form";
export type AssetStatus = "pending" | "approved" | "rejected";

export interface CampaignOption {
  id: string;
  channel: string;
  audience_description: string;
  reason: string;
  budget: number;
  cost_per_registration: number;
  estimated_registrations: number;
  selected: boolean;
}

export interface Asset {
  id: string;
  campaign_id: string;
  campaign_option_id: string | null;
  asset_type: AssetType;
  content: Record<string, unknown>;
  status: AssetStatus;
  version: number;
  created_at: string;
  approved_at: string | null;
  approved_by_id: string | null;
  violations: string[];
}

export interface Campaign {
  id: string;
  brief_id: string;
  status: CampaignStatus;
  created_at: string;
  launched_at: string | null;
  brief: Brief;
  options: CampaignOption[];
  assets: Asset[];
  total_selected_budget: number;
  total_estimated_registrations: number;
}

export interface CampaignSummary {
  id: string;
  brief_id: string;
  status: CampaignStatus;
  created_at: string;
  launched_at: string | null;
  brief: Brief;
}

export interface AuditLog {
  id: string;
  user_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  metadata: Record<string, unknown>;
  timestamp: string;
  user: User;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatResponse {
  reply: string;
  action: string | null;
  action_data: Record<string, unknown> | null;
  requires_confirmation: boolean;
}
