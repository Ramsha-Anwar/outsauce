import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../supabase/supabase.service';
import { DEFAULT_PLATFORM_SETTINGS, normalizePlatformSettings, type PlatformSettings } from './platform-settings';

@Injectable()
export class AdminService {
  constructor(private readonly supabaseService: SupabaseService) {}

  private get supabase() {
    return this.supabaseService.getAdminClient();
  }

  async getPlatformAnalytics() {
    const [
      { count: usersCount },
      { count: jobsCount },
      { count: applicationsCount },
    ] = await Promise.all([
      this.supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true }),
      this.supabase.from('opportunities').select('*', { count: 'exact', head: true }),
      this.supabase.from('applications').select('*', { count: 'exact', head: true }),
    ]);

    return {
      totalUsers: usersCount || 0,
      totalJobs: jobsCount || 0,
      totalApplications: applicationsCount || 0,
    };
  }

  async getJobs(source?: string) {
    let query = this.supabase
      .from('opportunities')
      .select('id,title,company_name,source_key,job_type,status,is_active,location,published_at,created_at')
      .order('created_at', { ascending: false })
      .limit(500);
    if (source === 'employer') query = query.eq('job_type', 'employer_posted');
    if (source === 'external') query = query.eq('job_type', 'external');
    const { data, error } = await query;
    if (error) throw new InternalServerErrorException(error.message);
    return data ?? [];
  }

  async deleteJob(jobId: string) {
    const { data, error } = await this.supabase
      .from('opportunities')
      .delete()
      .eq('id', jobId)
      .select('id')
      .maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    return { deleted: Boolean(data) };
  }

  async getPlatformSettings(): Promise<PlatformSettings> {
    const { data, error } = await this.supabase
      .from('admin_platform_settings')
      .select('settings')
      .eq('id', 'global')
      .maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    return normalizePlatformSettings(data?.settings ?? DEFAULT_PLATFORM_SETTINGS);
  }

  async updatePlatformSettings(input: Partial<PlatformSettings>) {
    const settings = normalizePlatformSettings(input);
    const { error } = await this.supabase
      .from('admin_platform_settings')
      .upsert({ id: 'global', settings, updated_at: new Date().toISOString() }, { onConflict: 'id' });
    if (error) throw new InternalServerErrorException(error.message);
    return settings;
  }

  async getUsers() {
    const { data, error } = await this.supabase
      .from('profiles')
      .select(
        `
        id, 
        email, 
        full_name, 
        user_type, 
        created_at, 
        is_admin,
        subscriptions(plan)
      `,
      )
      .order('created_at', { ascending: false });

    if (error) throw new InternalServerErrorException(error.message);

    return data.map((user) => ({
      ...user,
      plan: user.subscriptions?.[0]?.plan || 'free',
    }));
  }

  async createUser(email: string, fullName: string, password?: string) {
    const { data: authUser, error: authError } =
      await this.supabase.auth.admin.createUser({
        email,
        password: password || 'Outsauce123!',
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });

    if (authError) throw new InternalServerErrorException(authError.message);

    await this.supabase
      .from('profiles')
      .update({ full_name: fullName })
      .eq('id', authUser.user.id);

    return authUser.user;
  }

  async updateUser(
    userId: string,
    updates: { fullName?: string; isAdmin?: boolean; userType?: string },
  ) {
    const { error } = await this.supabase
      .from('profiles')
      .update({
        full_name: updates.fullName,
        is_admin: updates.isAdmin,
        user_type: updates.userType,
      })
      .eq('id', userId);

    if (error) throw new InternalServerErrorException(error.message);
    return { success: true };
  }

  async deleteUser(userId: string) {
    const { error } = await this.supabase.auth.admin.deleteUser(userId);
    if (error) throw new InternalServerErrorException(error.message);
    return { success: true };
  }

  async updateUserPlan(userId: string, plan: string) {
    const allowed = ['free', 'starter', 'pro', 'enterprise'];
    if (!allowed.includes(plan)) {
      throw new InternalServerErrorException(
        `Invalid plan "${plan}". Must be one of: ${allowed.join(', ')}`,
      );
    }

    const { data: existing } = await this.supabase
      .from('subscriptions')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    if (existing) {
      const { error } = await this.supabase
        .from('subscriptions')
        .update({ plan })
        .eq('user_id', userId);
      if (error) throw new InternalServerErrorException(error.message);
    } else {
      const now = new Date();
      const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      const { error } = await this.supabase.from('subscriptions').insert({
        user_id: userId,
        plan,
        status: 'active',
        current_period_start: now.toISOString(),
        current_period_end: periodEnd.toISOString(),
      });
      if (error) throw new InternalServerErrorException(error.message);
    }

    return { success: true };
  }
}
