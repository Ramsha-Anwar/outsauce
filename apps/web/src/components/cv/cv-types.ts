export interface ParsedCvData {
  skills: string[];
  experience: Array<{
    role: string | null;
    company: string | null;
    duration: string | null;
    description: string | null;
  }>;
  education: Array<{
    degree: string | null;
    institution: string | null;
    year: string | null;
  }>;
  contact?: { email?: string | null; phone?: string | null; name?: string | null; linkedin?: string | null };
  summary?: string | null;
}

