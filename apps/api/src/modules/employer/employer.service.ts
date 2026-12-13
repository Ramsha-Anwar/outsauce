import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AiService } from '../ai/ai.service';
import { SupabaseService } from '../../supabase/supabase.service';
import type { SearchCandidatesDto } from './dto/search-candidates.dto';
import { NotificationsService } from '../notifications/notifications.service';

type Experience = {
  role?: string | null;
  company?: string | null;
  duration?: string | null;
  description?: string | null;
};
type Education = {
  degree?: string | null;
  institution?: string | null;
  year?: string | null;
};
type ProfileRow = {
  id: string;
  email?: string | null;
  full_name?: string | null;
  avatar_url?: string | null;
  headline?: string | null;
  bio?: string | null;
  skills?: string[] | null;
  extracted_skills?: string[] | null;
  extracted_experience?: Experience[] | null;
  extracted_education?: Education[] | null;
  resume_text?: string | null;
  location?: string | null;
  linkedin_url?: string | null;
  is_discoverable?: boolean | null;
  user_type?: string;
};
const selectCandidateFields =
  'id,full_name,avatar_url,headline,bio,skills,extracted_skills,extracted_experience,extracted_education,resume_text,location,linkedin_url,is_discoverable,user_type';

@Injectable()
export class EmployerService {
  private readonly logger = new Logger(EmployerService.name);

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly aiService: AiService,
    private readonly notifications?: NotificationsService,
  ) {}

  private get supabase() {
    return this.supabaseService.getAdminClient();
  }

  private async requireEmployer(userId: string) {
    const { data, error } = await this.supabase
      .from('profiles')
      .select('user_type')
      .eq('id', userId)
      .maybeSingle();
    if (error) {
      this.logger.error(`Employer role lookup failed: ${error.message}`);
      throw new InternalServerErrorException(
        'Could not verify employer access.',
      );
    }
    if (data?.user_type !== 'employer') {
      throw new ForbiddenException('Employer access is required.');
    }
  }

  async searchCandidates(userId: string, filters: SearchCandidatesDto) {
    await this.requireEmployer(userId);

    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 10;
    const start = (page - 1) * pageSize;
    const requiredSkills = (filters.skills ?? [])
      .map((skill) => skill.trim())
      .filter(Boolean);
    let searchFilter: string | undefined;
    if (filters.q?.trim()) {
      const rawQuery = filters.q.trim();
      const q = this.escapeLike(rawQuery);
      const arrayItem = this.escapePostgrestArrayItem(rawQuery);
      searchFilter = [
        `full_name.ilike.%${q}%`,
        `headline.ilike.%${q}%`,
        `bio.ilike.%${q}%`,
        `skills.ov.{${arrayItem}}`,
        `extracted_skills.ov.{${arrayItem}}`,
      ].join(',');
    }

    const buildQuery = () => {
      let query = this.supabase
        .from('profiles')
        .select(selectCandidateFields, { count: 'exact' })
        .eq('user_type', 'job_seeker')
        .eq('is_discoverable', true);
      if (filters.location)
        query = query.ilike('location', `%${this.escapeLike(filters.location)}%`);
      if (searchFilter) query = query.or(searchFilter);
      return query;
    };

    console.log('Search Query:', JSON.stringify({
      table: 'profiles',
      select: selectCandidateFields,
      filters: {
        user_type: 'job_seeker',
        is_discoverable: true,
        skills_filtered_case_insensitive_in_memory: requiredSkills.length ? requiredSkills : undefined,
        location_ilike: filters.location ? `%${this.escapeLike(filters.location)}%` : undefined,
        or: searchFilter,
      },
      order: { column: 'updated_at', ascending: false },
      range: requiredSkills.length ? 'fetch all candidate rows before skill filter' : [start, start + pageSize - 1],
    }));

    const firstRangeEnd = requiredSkills.length ? 999 : start + pageSize - 1;
    const { data: firstPage, error, count: exactCount } = await buildQuery()
      .order('updated_at', { ascending: false })
      .range(requiredSkills.length ? 0 : start, firstRangeEnd);
    if (error) {
      this.logger.error(`Candidate search query failed: ${error.message}`);
      throw new InternalServerErrorException(
        'Candidate search is unavailable.',
      );
    }

    let rows = (firstPage ?? []) as ProfileRow[];
    if (requiredSkills.length && rows.length === 1000) {
      for (let offset = 1000; offset < (exactCount ?? 1000); offset += 1000) {
        const nextPage = await buildQuery()
          .order('updated_at', { ascending: false })
          .range(offset, Math.min(offset + 999, (exactCount ?? offset + 1000) - 1));
        if (nextPage.error) {
          this.logger.error(`Candidate search pagination failed: ${nextPage.error.message}`);
          throw new InternalServerErrorException('Candidate search is unavailable.');
        }
        rows = rows.concat((nextPage.data ?? []) as ProfileRow[]);
        if ((nextPage.data ?? []).length < 1000) break;
      }
    }

    let candidates = rows.filter(
      (row: ProfileRow) =>
        row.user_type === 'job_seeker' && row.is_discoverable === true,
    );
    if (requiredSkills.length) {
      const normalizedRequired = requiredSkills.map((skill) => skill.toLocaleLowerCase());
      candidates = candidates.filter((candidate) => {
        const candidateSkills = this.getSkills(candidate).map((skill) => skill.toLocaleLowerCase());
        return normalizedRequired.some((skill) => candidateSkills.includes(skill));
      });
      candidates = candidates.slice(start, start + pageSize);
    }
    const ranked = candidates
      .map((profile) => ({ profile, ...this.ruleScore(profile, filters) }))
      .sort((a, b) => b.score - a.score);

    return {
      candidates: ranked.map(({ profile, score, reason }) => ({
        id: profile.id,
        name: profile.full_name,
        avatar_url: profile.avatar_url,
        headline: profile.headline,
        match_score: score,
        match_reasons: reason,
        skills: this.getSkills(profile).slice(0, 3),
        top_skills: this.getSkills(profile).slice(0, 3),
        location: profile.location,
        is_discoverable: true,
        experience: this.profileExperience(profile),
        education: this.profileEducation(profile),
        extracted_experience: this.profileExperience(profile),
        extracted_education: this.profileEducation(profile),
      })),
      totalCount: requiredSkills.length ? rows.filter((row) => row.user_type === 'job_seeker' && row.is_discoverable === true && this.getSkills(row).some((candidateSkill) => requiredSkills.some((skill) => candidateSkill.toLocaleLowerCase() === skill.toLocaleLowerCase()))).length : exactCount ?? candidates.length,
      page,
      pageSize,
    };
  }

  async getCandidate(requesterId: string, candidateId: string) {
    await this.requireEmployer(requesterId);
    const { data, error } = await this.supabase
      .from('profiles')
      .select(
        `id,email,full_name,avatar_url,headline,bio,skills,extracted_skills,extracted_experience,extracted_education,resume_text,location,linkedin_url,is_discoverable,user_type`,
      )
      .eq('id', candidateId)
      .eq('user_type', 'job_seeker')
      .eq('is_discoverable', true)
      .maybeSingle();

    if (error) {
      this.logger.error(`Candidate profile lookup failed: ${error.message}`);
      throw new InternalServerErrorException(
        'Candidate profile is unavailable.',
      );
    }
    const profile = data as ProfileRow | null;
    if (!profile || profile.is_discoverable !== true) {
      throw new NotFoundException('Candidate profile not found.');
    }

    if (this.notifications) {
      try {
        await this.notifications.create({
          userId: candidateId,
          type: 'system_alert',
          title: 'Your profile was viewed',
          message: 'An employer viewed your candidate profile.',
          link: '/notifications',
        });
      } catch (notificationError) {
        this.logger.warn(
          `Could not notify candidate ${candidateId} about a profile view: ${this.errorMessage(notificationError)}`,
        );
      }
    }

    return {
      id: profile.id,
      name: profile.full_name,
      avatar_url: profile.avatar_url,
      headline: profile.headline,
      bio: profile.bio,
      skills: this.getSkills(profile),
      experience: this.profileExperience(profile),
      education: this.profileEducation(profile),
      extracted_experience: this.profileExperience(profile),
      extracted_education: this.profileEducation(profile),
      location: profile.location,
      is_discoverable: true,
      email: profile.email ?? null,
      linkedin_url: profile.linkedin_url ?? null,
      contact: {
        email: profile.email ?? null,
        linkedin_url: profile.linkedin_url ?? null,
      },
    };
  }

  private ruleScore(profile: ProfileRow, filters: SearchCandidatesDto) {
    const normalizedSkills = this.getSkills(profile).map((skill) =>
      skill.toLocaleLowerCase(),
    );
    const requiredSkills = (filters.skills ?? []).map((skill) =>
      skill.toLocaleLowerCase(),
    );
    const matchingSkills = requiredSkills.filter((skill) =>
      normalizedSkills.some(
        (candidateSkill) =>
          candidateSkill === skill ||
          candidateSkill.includes(skill) ||
          skill.includes(candidateSkill),
      ),
    );
    const queryTerms = (filters.q ?? '')
      .toLocaleLowerCase()
      .split(/[^\p{L}\p{N}+#.]+/u)
      .filter((term) => term.length > 1);
    const searchable = [
      profile.headline,
      ...this.getSkills(profile),
      ...(profile.extracted_experience ?? []).flatMap((item) => [
        item.role,
        item.company,
      ]),
    ]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase();
    const matchingTerms = queryTerms.filter((term) => searchable.includes(term));
    const skillRatio = requiredSkills.length
      ? matchingSkills.length / requiredSkills.length
      : 0;
    const termRatio = queryTerms.length
      ? matchingTerms.length / queryTerms.length
      : 0;
    const hasSkillSignal = requiredSkills.length > 0;
    const hasQuerySignal = queryTerms.length > 0;
    const relevance =
      hasSkillSignal && hasQuerySignal
        ? skillRatio * 70 + termRatio * 30
        : hasSkillSignal
          ? skillRatio * 100
          : hasQuerySignal
            ? termRatio * 100
            : 0;
    const locationMatch = Boolean(
      filters.location &&
      profile.location
        ?.toLocaleLowerCase()
        .includes(filters.location.toLocaleLowerCase()),
    );
    const score = Math.min(
      100,
      Math.round(relevance * 0.85 + (locationMatch ? 15 : 0)),
    );
    const reasons: string[] = [];
    if (matchingSkills.length)
      reasons.push(`Matched ${matchingSkills.length} skills: ${matchingSkills.join(', ')}`);
    if (matchingTerms.length)
      reasons.push(`Matched search terms: ${matchingTerms.join(', ')}`);
    if (locationMatch) reasons.push(`Location matches: ${profile.location}`);
    if (reasons.length === 0) reasons.push('No matching skills, terms, or location found.');
    return { score, reason: reasons };
  }

  async shortlistCandidate(employerId: string, candidateId: string) {
    await this.requireEmployer(employerId);
    const { data: candidate, error: candidateError } = await this.supabase
      .from('profiles')
      .select('id,full_name,user_type,is_discoverable')
      .eq('id', candidateId)
      .eq('user_type', 'job_seeker')
      .eq('is_discoverable', true)
      .maybeSingle();
    if (candidateError) throw new InternalServerErrorException('Could not verify candidate profile.');
    if (!candidate) throw new NotFoundException('Candidate profile not found.');

    const { error } = await this.supabase
      .from('employer_shortlists')
      .insert({ employer_id: employerId, candidate_id: candidateId });
    if (error && error.code !== '23505') {
      this.logger.error(`Could not shortlist candidate: ${error.message}`);
      throw new InternalServerErrorException('Could not shortlist this candidate.');
    }

    if (!error && this.notifications) {
      try {
        await this.notifications.create({
          userId: candidateId,
          type: 'system_alert',
          title: 'You were shortlisted',
          message: 'An employer added your profile to their shortlist.',
          link: '/notifications',
        });
      } catch (notificationError) {
        this.logger.warn(`Could not notify shortlisted candidate ${candidateId}: ${this.errorMessage(notificationError)}`);
      }
    }
    return { shortlisted: true, candidateId };
  }

  private getSkills(profile: ProfileRow) {
    return [
      ...new Set(
        [...(profile.skills ?? []), ...(profile.extracted_skills ?? [])]
          .map((skill) => skill.trim())
          .filter(Boolean),
      ),
    ];
  }

  private profileExperience(profile: ProfileRow): Experience[] {
    if (profile.extracted_experience?.length) return profile.extracted_experience;
    return this.resumeSection(profile.resume_text, 'experience').map((line) => {
      const [role, company, duration, ...description] = line.split('|').map((part) => part.trim());
      return line.includes('|')
        ? { role: role || null, company: company || null, duration: duration || null, description: description.join(' | ') || null }
        : { role: line, company: null, duration: null, description: null };
    });
  }

  private profileEducation(profile: ProfileRow): Education[] {
    if (profile.extracted_education?.length) return profile.extracted_education;
    return this.resumeSection(profile.resume_text, 'education').map((line) => {
      const [degree, institution, year] = line.split('|').map((part) => part.trim());
      return line.includes('|')
        ? { degree: degree || null, institution: institution || null, year: year || null }
        : { degree: line, institution: null, year: null };
    });
  }

  private resumeSection(resumeText: string | null | undefined, section: 'experience' | 'education') {
    if (!resumeText?.trim()) return [];
    const heading = section === 'experience' ? 'experience' : 'education';
    const nextHeading = section === 'experience'
      ? '(?:education|skills|projects|certifications)'
      : '(?:experience|skills|projects|certifications)';
    const match = resumeText.match(new RegExp(`(?:^|\\n)\\s*${heading}\\s*:?\\s*\\n([\\s\\S]*?)(?=\\n\\s*${nextHeading}\\s*:?|$)`, 'i'));
    if (!match?.[1]) return [];
    return match[1].split(/\r?\n/).map((line) => line.replace(/^\s*[-*•\d.)]+\s*/, '').trim()).filter(Boolean);
  }

  private escapeLike(value: string) {
    return value.replace(/[\\%_(),.]/g, (character) => `\\${character}`);
  }

  private escapePostgrestArrayItem(value: string) {
    return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
  }

  private errorMessage(error: unknown) {
    return error instanceof Error ? error.message : String(error);
  }
}
