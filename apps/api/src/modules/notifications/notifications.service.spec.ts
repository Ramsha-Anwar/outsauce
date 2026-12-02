import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  const userA = '11111111-1111-4111-8111-111111111111';
  let service: NotificationsService;
  let query: any;
  let supabase: { from: jest.Mock };

  const notification = {
    id: 'notification-1',
    user_id: userA,
    type: 'job_match',
    title: 'New match',
    message: 'A role matches your profile.',
    read: false,
  };

  beforeEach(() => {
    query = {
      select: jest.fn(),
      eq: jest.fn(),
      in: jest.fn(),
      order: jest.fn(),
      limit: jest.fn(),
      update: jest.fn(),
      insert: jest.fn(),
      single: jest.fn(),
      maybeSingle: jest.fn(),
      then: jest.fn((resolve) =>
        resolve({ data: [notification], count: 1, error: null }),
      ),
    };
    for (const method of [
      'select',
      'eq',
      'in',
      'order',
      'limit',
      'update',
      'insert',
    ]) {
      query[method].mockReturnValue(query);
    }
    query.single.mockResolvedValue({ data: notification, error: null });
    query.maybeSingle.mockResolvedValue({ data: notification, error: null });
    supabase = { from: jest.fn().mockReturnValue(query) };
    service = new NotificationsService({
      getAdminClient: () => supabase,
    } as any);
  });

  it('creates an allowed system notification', async () => {
    await expect(
      service.create({
        userId: userA,
        type: 'job_match',
        title: 'New match',
        message: 'A role matches your profile.',
      }),
    ).resolves.toEqual(notification);
    expect(query.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: userA,
        type: 'job_match',
      }),
    );
  });

  it('rejects user-to-user notification types', async () => {
    await expect(
      service.create({
        userId: userA,
        type: 'message_received',
        title: 'New message',
        message: 'Message content',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it('lists only allowed notifications scoped to the requesting user', async () => {
    await expect(service.findByUserId(userA)).resolves.toEqual([notification]);
    expect(query.eq).toHaveBeenCalledWith('user_id', userA);
    expect(query.in).toHaveBeenCalledWith('type', [
      'job_match',
      'sync_complete',
      'system_alert',
    ]);
  });

  it('marks the requesting user’s own notification as read', async () => {
    await expect(service.markAsRead(userA, notification.id)).resolves.toEqual(
      notification,
    );
    expect(query.eq).toHaveBeenCalledWith('user_id', userA);
  });

  it('rejects marking another user’s notification as read', async () => {
    query.maybeSingle.mockResolvedValue({ data: null, error: null });
    await expect(
      service.markAsRead(userA, notification.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(query.eq).toHaveBeenCalledWith('user_id', userA);
  });

  it('marks all notifications read only for the requesting user', async () => {
    await expect(service.markAllAsRead(userA)).resolves.toEqual({ updated: 1 });
    expect(query.eq).toHaveBeenCalledWith('user_id', userA);
    expect(query.eq).toHaveBeenCalledWith('read', false);
  });
});
