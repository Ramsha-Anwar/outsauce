import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { z } from 'zod';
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
  location?: string | null;
  linkedin_url?: string | null;
  is_discoverable?: boolean | null;
  user_type?: string;
};
type RankedEntry = { id: string; score: number; reason: string };

const rankingSchema = z.object({
  rankings: z
    .array(
      z.object({
        id: z.string().uuid(),
        score: z.number().min(0).max(100),
        reason: z.string().trim().min(1).max(500),
      }),
    )
    .max(20),
});

const selectCandidateFields =
  'id,full_name,avatar_url,headline,bio,skills,extracted_skills,extracted_experience,extracted_education,location,linkedin_url,is_discoverable,user_type';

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
    let query = this.supabase
      .from('profiles')
      .select(selectCandidateFields, { count: 'exact' })
      .eq('user_type', 'job_seeker')
      .eq('is_discoverable', true);

    const requiredSkills = (filters.skills ?? [])
      .map((skill) => skill.trim())
      .filter(Boolean);
    if (requiredSkills.length)
      query = query.overlaps('extracted_skills', requiredSkills);
    if (filters.location)
      query = query.ilike('location', `%${this.escapeLike(filters.location)}%`);
    if (filters.q?.trim()) {
      const q = this.escapeLike(filters.q.trim());
      query = query.or(
        `full_name.ilike.%${q}%,headline.ilike.%${q}%,bio.ilike.%${q}%`,
      );
    }

    const { data, error, count } = await query
      .order('updated_at', { ascending: false })
      .range(start, start + pageSize - 1);
    if (error) {
      this.logger.error(`Candidate search query failed: ${error.message}`);
      throw new InternalServerErrorException(
        'Candidate search is unavailable.',
      );
    }

    const candidates = (data ?? []).filter(
      (row: ProfileRow) =>
        row.user_type === 'job_seeker' && row.is_discoverable === true,
    ) as ProfileRow[];
    const ranked = await this.rankCandidates(candidates, filters);

    return {
      candidates: ranked.map(({ profile, score, reason }) => ({
        id: profile.id,
        name: profile.full_name,
        avatar_url: profile.avatar_url,
        headline: profile.headline,
        match_score: score,
        match_reasons: [reason],
        skills: this.getSkills(profile).slice(0, 3),
        top_skills: this.getSkills(profile).slice(0, 3),
        location: profile.location,
        is_discoverable: true,
      })),
      totalCount: count ?? candidates.length,
      page,
      pageSize,
    };
  }

  async getCandidate(requesterId: string, candidateId: string) {
    await this.requireEmployer(requesterId);
    const { data, error } = await this.supabase
      .from('profiles')
      .select(
        `id,email,full_name,avatar_url,headline,bio,skills,extracted_skills,extracted_experience,extracted_education,location,linkedin_url,is_discoverable,user_type`,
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
      experience: profile.extracted_experience ?? [],
      education: profile.extracted_education ?? [],
      location: profile.location,
      is_discoverable: true,
      email: profile.email ?? null,
      linkedin_url: profile.linkedin_url ?? null,
      contact: {
        email: profile.email ?? null,
        linkedin_url: profile.linkedin_url ?? null,
      },
      match_reasons: [],
    };
  }

  private async rankCandidates(
    candidates: ProfileRow[],
    filters: SearchCandidatesDto,
  ) {
    if (candidates.length === 0)
      return [] as Array<{
        profile: ProfileRow;
        score: number;
        reason: string;
      }>;

    try {
      const response = await this.aiService.generate({
        prompt: this.buildRankingPrompt(candidates, filters),
        temperature: 0.1,
        maxTokens: 1000,
        responseFormat: 'json',
      });
      const parsed = this.parseRankingResponse(response);
      if (!parsed) throw new Error('AI returned malformed ranking JSON.');

      const byId = new Map(parsed.rankings.map((entry) => [entry.id, entry]));
      const valid = candidates
        .map((profile) => ({ profile, rank: byId.get(profile.id) }))
        .map(({ profile, rank }) => ({
          profile,
          score: rank
            ? Math.round(rank.score)
            : this.ruleScore(profile, filters).score,
          reason: rank?.reason ?? this.ruleScore(profile, filters).reason,
        }));
      return valid.sort((a, b) => b.score - a.score);
    } catch (error) {
      this.logger.warn(
        `AI candidate ranking failed; using rule-based scores: ${this.errorMessage(error)}`,
      );
      return candidates
        .map((profile) => ({ profile, ...this.ruleScore(profile, filters) }))
        .sort((a, b) => b.score - a.score);
    }
  }

  private buildRankingPrompt(
    candidates: ProfileRow[],
    filters: SearchCandidatesDto,
  ) {
    const rows = candidates.map((candidate) => ({
      id: candidate.id,
      headline: candidate.headline,
      skills: this.getSkills(candidate),
      location: candidate.location,
      experience: (candidate.extracted_experience ?? []).map((item) => ({
        role: item.role,
        company: item.company,
        duration: item.duration,
      })),
    }));
    return [
      'Rank these discoverable job seeker profiles for the employer search below. Use only the supplied profile facts; do not infer skills or experience.',
      `Search: ${filters.q || 'No free-text query'}`,
      `Required skills: ${(filters.skills ?? []).join(', ') || 'None specified'}`,
      `Location preference: ${filters.location || 'None specified'}`,
      `Work mode preference: ${filters.workMode || 'Not specified; candidate work-mode data is not currently stored.'}`,
      'Return a JSON object with a rankings array. Each entry must contain id, score (integer 0-100), and one concise factual reason. Include each candidate once and sort by score descending.',
      `Candidates: ${JSON.stringify(rows)}`,
    ].join('\n\n');
  }

  private parseRankingResponse(
    text: string,
  ): { rankings: RankedEntry[] } | null {
    const cleaned = text
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '');
    try {
      const value: unknown = JSON.parse(cleaned);
      const normalized = Array.isArray(value) ? { rankings: value } : value;
      const parsed = rankingSchema.safeParse(normalized);
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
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
    const matchingTerms = queryTerms.filter((term) =>
      searchable.includes(term),
    );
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
    const reason = matchingSkills.length
      ? `Matches ${matchingSkills.length} of ${requiredSkills.length} requested skills${locationMatch ? ' and matches the preferred location' : ''}.`
      : matchingTerms.length
        ? `Profile contains ${matchingTerms.length} matching search terms${locationMatch ? ' and matches the preferred location' : ''}.`
        : locationMatch
          ? 'Matches the preferred location; no requested skills or terms matched.'
          : 'No requested skills or search terms were found in the available profile data.';
    return { score, reason };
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

  private escapeLike(value: string) {
    return value.replace(/[\\%_(),.]/g, (character) => `\\${character}`);
  }

  private errorMessage(error: unknown) {
    return error instanceof Error ? error.message : String(error);
  }
}
