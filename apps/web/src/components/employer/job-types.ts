import type { Opportunity } from "@outsauce/shared";

export type EmployerJob = Opportunity & {
  description: string | null;
  contact_email: string | null;
  is_active: boolean;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
};

export interface EmployerJobsResponse {
  items: EmployerJob[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface EmployerJobInput {
  title: string;
  company_name: string;
  description: string;
  location: string | null;
  work_mode: "remote" | "onsite" | "hybrid" | "unknown";
  employment_type:
    | "full_time"
    | "part_time"
    | "contract"
    | "internship"
    | "temporary"
    | "unknown";
  seniority: string | null;
  categories: string[];
  contact_email: string | null;
  apply_url: string | null;
}
