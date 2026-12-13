export type ProfileUserType = 'job_seeker' | 'employer';

export interface ProfileSettings {
  id: string;
  email: string;
  full_name: string | null;
  user_type: string;
  headline: string | null;
  bio: string | null;
  interests: string[] | null;
  skills: string[] | null;
  target_roles: string[] | null;
  location: string | null;
  linkedin_url: string | null;
  website_url: string | null;
  is_discoverable: boolean | null;
  resume_text: string | null;
  company_name: string | null;
  company_website: string | null;
  industry: string | null;
  company_size: string | null;
  company_description: string | null;
}

export interface ProfileUpdatePayload {
  full_name: string;
  user_type: ProfileUserType;
  headline: string;
  bio: string;
  interests: string[];
  skills: string[];
  target_roles: string[];
  location: string;
  linkedin_url: string;
  website_url: string;
  is_discoverable: boolean;
  resume_text: string;
  company_name: string;
  company_website: string;
  industry: string;
  company_size: string;
  company_description: string;
}
