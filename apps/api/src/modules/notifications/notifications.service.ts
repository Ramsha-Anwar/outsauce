import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { SupabaseService } from '../../supabase/supabase.service';

export const ALLOWED_NOTIFICATION_TYPES = [
  'job_match',
  'sync_complete',
  'system_alert',
] as const;

export type SystemNotificationType =
  (typeof ALLOWED_NOTIFICATION_TYPES)[number];

export interface CreateNotificationInput {
  userId: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
}

@Injectable()
export class NotificationsService {
  private readonly welcomeNotifications = new Map<string, Promise<unknown>>();

  constructor(private readonly supabaseService: SupabaseService) {}

  private get supabase() {
    return this.supabaseService.getAdminClient();
  }

  async createWelcomeIfMissing(userId: string) {
    const existingRequest = this.welcomeNotifications.get(userId);
    if (existingRequest) return existingRequest;
    const request = this.createWelcomeNotificationIfMissing(userId);
    this.welcomeNotifications.set(userId, request);
    try {
      return await request;
    } finally {
      if (this.welcomeNotifications.get(userId) === request) {
        this.welcomeNotifications.delete(userId);
      }
    }
  }

  private async createWelcomeNotificationIfMissing(userId: string) {
    const title = 'Welcome to OutSauce!';
    const message = 'Complete your profile to get started.';
    const { data, error } = await this.supabase
      .from('notifications')
      .select('id')
      .eq('user_id', userId)
      .eq('type', 'system_alert')
      .eq('title', title)
      .limit(1);
    if (error) throw new InternalServerErrorException(error.message);
    if (data?.length) return null;
    return this.create({
      userId,
      type: 'system_alert',
      title,
      message,
      link: '/onboarding',
    });
  }

  async findByUserId(userId: string) {
    const { data, error } = await this.supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .in('type', [...ALLOWED_NOTIFICATION_TYPES])
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw new InternalServerErrorException(error.message);
    return data ?? [];
  }

  async getUnreadCount(userId: string) {
    const { count, error } = await this.supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('read', false)
      .in('type', [...ALLOWED_NOTIFICATION_TYPES]);

    if (error) throw new InternalServerErrorException(error.message);
    return { count: count ?? 0 };
  }

  async markAsRead(userId: string, notificationId: string) {
    const { data, error } = await this.supabase
      .from('notifications')
      .update({ read: true })
      .eq('id', notificationId)
      .eq('user_id', userId)
      .in('type', [...ALLOWED_NOTIFICATION_TYPES])
      .select('*')
      .maybeSingle();

    if (error) throw new InternalServerErrorException(error.message);
    if (!data) {
      throw new ForbiddenException(
        'Notification not found or you do not have access to it',
      );
    }
    return data;
  }

  async markAsUnread(userId: string, notificationId: string) {
    const { data, error } = await this.supabase
      .from('notifications')
      .update({ read: false })
      .eq('id', notificationId)
      .eq('user_id', userId)
      .in('type', [...ALLOWED_NOTIFICATION_TYPES])
      .select('*')
      .maybeSingle();

    if (error) throw new InternalServerErrorException(error.message);
    if (!data) {
      throw new ForbiddenException(
        'Notification not found or you do not have access to it',
      );
    }
    return data;
  }

  async deleteNotification(userId: string, notificationId: string) {
    const { data, error } = await this.supabase
      .from('notifications')
      .delete()
      .eq('id', notificationId)
      .eq('user_id', userId)
      .in('type', [...ALLOWED_NOTIFICATION_TYPES])
      .select('id')
      .maybeSingle();

    if (error) throw new InternalServerErrorException(error.message);
    if (!data) {
      throw new ForbiddenException(
        'Notification not found or you do not have access to it',
      );
    }
    return { deleted: true };
  }

  async markAllAsRead(userId: string) {
    const { data, error } = await this.supabase
      .from('notifications')
      .update({ read: true })
      .eq('user_id', userId)
      .eq('read', false)
      .in('type', [...ALLOWED_NOTIFICATION_TYPES])
      .select('id');

    if (error) throw new InternalServerErrorException(error.message);
    return { updated: data?.length ?? 0 };
  }

  async create(input: CreateNotificationInput) {
    if (
      !ALLOWED_NOTIFICATION_TYPES.includes(input.type as SystemNotificationType)
    ) {
      throw new BadRequestException(
        `Notification type ${input.type} not allowed`,
      );
    }

    const { data, error } = await this.supabase
      .from('notifications')
      .insert({
        user_id: input.userId,
        type: input.type,
        title: input.title,
        message: input.message,
        link: input.link ?? null,
      })
      .select('*')
      .single();

    if (error) throw new InternalServerErrorException(error.message);
    return data;
  }
}
