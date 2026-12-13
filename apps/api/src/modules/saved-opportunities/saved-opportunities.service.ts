import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../../supabase/supabase.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class SavedOpportunitiesService {
  private readonly logger = new Logger(SavedOpportunitiesService.name);
  constructor(
    private readonly supabase: SupabaseService,
    private readonly notifications?: NotificationsService,
  ) {}
  private client() {
    return this.supabase.getAdminClient();
  }

  async save(
    userId: string,
    opportunityId: string,
  ): Promise<{ created: boolean }> {
    const client = this.client();
    const { data: opportunity, error: lookupError } = await client
      .from('opportunities')
      .select('id,is_active,status')
      .eq('id', opportunityId)
      .maybeSingle();
    if (lookupError)
      throw new InternalServerErrorException('Could not validate opportunity');
    if (
      !opportunity ||
      !opportunity.is_active ||
      opportunity.status === 'closed'
    )
      throw new NotFoundException('Opportunity not found or unavailable');
    const { data: inserted, error } = await client
      .from('saved_opportunities')
      .upsert(
        { user_id: userId, opportunity_id: opportunityId },
        { onConflict: 'user_id,opportunity_id', ignoreDuplicates: true },
      )
      .select('id')
      .maybeSingle();
    if (error)
      throw new InternalServerErrorException('Could not save opportunity');
    if (inserted && this.notifications) {
      try {
        await this.notifications.create({
          userId,
          type: 'system_alert',
          title: 'Job saved',
          message: 'You saved a job.',
          link: '/dashboard/saved',
        });
      } catch (notificationError) {
        // Saving the job should still succeed if notification delivery fails.
        this.logger.warn(
          `Could not notify ${userId} about a saved job: ${notificationError instanceof Error ? notificationError.message : String(notificationError)}`,
        );
      }
    }
    return { created: Boolean(inserted) };
  }

  async unsave(userId: string, opportunityId: string): Promise<void> {
    const client = this.client();
    const { error, count } = await client
      .from('saved_opportunities')
      .delete({ count: 'exact' })
      .eq('user_id', userId)
      .eq('opportunity_id', opportunityId);
    if (error)
      throw new InternalServerErrorException(
        'Could not remove saved opportunity',
      );
    if (!count) {
      const { data, error: lookupError } = await client
        .from('saved_opportunities')
        .select('id')
        .eq('opportunity_id', opportunityId)
        .limit(1)
        .maybeSingle();
      if (lookupError)
        throw new InternalServerErrorException(
          'Could not verify saved opportunity',
        );
      if (data)
        throw new ForbiddenException(
          'Saved opportunity belongs to another user',
        );
    }
  }

  async getSaved(userId: string, page = 1, pageSize = 20) {
    const currentPage = Math.max(1, page);
    const size = Math.min(100, Math.max(1, pageSize));
    const { data, error, count } = await this.client()
      .from('saved_opportunities')
      .select(
        'id,saved_at,notes,opportunity:opportunities(id,source_key,external_id,source_url,title,company_name,location,description_excerpt,work_mode,employment_type,seniority,categories,remote_regions,salary_min,salary_max,salary_currency,salary_period,status,published_at,deadline,apply_url,created_at,updated_at,job_type,is_active)',
        { count: 'exact' },
      )
      .eq('user_id', userId)
      .order('saved_at', { ascending: false })
      .range((currentPage - 1) * size, currentPage * size - 1);
    if (error)
      throw new InternalServerErrorException(
        'Could not load saved opportunities',
      );
    return {
      items: data ?? [],
      totalCount: count ?? 0,
      page: currentPage,
      pageSize: size,
    };
  }
}
