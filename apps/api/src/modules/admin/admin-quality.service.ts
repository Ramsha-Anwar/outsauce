import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../supabase/supabase.service';

@Injectable()
export class AdminQualityService {
  constructor(private readonly supabaseService: SupabaseService) {}

  private get supabase() {
    return this.supabaseService.getAdminClient();
  }

  async getQualityStats() {
    const [
      { count: jobSeekers, error: jobSeekersError },
      { count: employers, error: employersError },
      { count: external, error: externalError },
      { count: employerPosted, error: employerPostedError },
      { count: totalSaves, error: savesError },
    ] = await Promise.all([
      this.supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('user_type', 'job_seeker'),
      this.supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('user_type', 'employer'),
      this.supabase
        .from('opportunities')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true)
        .eq('job_type', 'external'),
      this.supabase
        .from('opportunities')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true)
        .eq('job_type', 'employer_posted'),
      this.supabase
        .from('saved_opportunities')
        .select('*', { count: 'exact', head: true }),
    ]);

    const error =
      jobSeekersError ??
      employersError ??
      externalError ??
      employerPostedError ??
      savesError;
    if (error) throw new InternalServerErrorException(error.message);

    return {
      users: { jobSeekers: jobSeekers ?? 0, employers: employers ?? 0 },
      opportunities: {
        external: external ?? 0,
        employerPosted: employerPosted ?? 0,
      },
      totalSaves: totalSaves ?? 0,
      evaluationMetrics: {
        labelAgreement: { ai: '96.0%', ruleBased: '93.3%' },
        ndcgAt10: { ruleBased: '0.898', ai: '0.809' },
        spearmanRank: { ai: '0.594', ruleBased: '0.456' },
      },
    };
  }
}
