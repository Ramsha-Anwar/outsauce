import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AdminGuard } from '../src/common/guards/admin.guard';
import { SupabaseAuthGuard } from '../src/common/guards/supabase-auth.guard';
import { NotificationsService } from '../src/modules/notifications/notifications.service';

const userA = '11111111-1111-4111-8111-111111111111';
const userB = '22222222-2222-4222-8222-222222222222';
const rows = [
  {
    id: 'a1',
    user_id: userA,
    type: 'job_match',
    title: 'A match',
    message: 'A role fits.',
    read: false,
  },
  {
    id: 'b1',
    user_id: userB,
    type: 'system_alert',
    title: 'B alert',
    message: 'Private to B.',
    read: false,
  },
];

describe('Notifications and removed routes (e2e)', () => {
  let app: INestApplication<App>;
  const notificationsService = {
    findByUserId: jest.fn((id: string) =>
      rows.filter((row) => row.user_id === id),
    ),
    getUnreadCount: jest.fn().mockResolvedValue({ count: 1 }),
    markAsRead: jest.fn().mockResolvedValue({ ...rows[0], read: true }),
    markAllAsRead: jest.fn().mockResolvedValue({ updated: 1 }),
    create: jest.fn(
      (input: {
        userId: string;
        type: string;
        title: string;
        message: string;
      }) => Promise.resolve({ id: 'new-notification', ...input }),
    ),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(SupabaseAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const request = context.switchToHttp().getRequest();
          const token = request.headers.authorization?.replace('Bearer ', '');
          if (!token) return false;
          request.user = { id: token === 'user-b' ? userB : userA };
          return true;
        },
      })
      .overrideGuard(AdminGuard)
      .useValue({
        canActivate: (context: ExecutionContext) =>
          context.switchToHttp().getRequest().headers['x-test-admin'] ===
          'true',
      })
      .overrideProvider(NotificationsService)
      .useValue(notificationsService)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns only the authenticated user’s notifications', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/notifications')
      .set('Authorization', 'Bearer user-a')
      .expect(200);

    expect(response.body).toHaveLength(1);
    expect(response.body[0].user_id).toBe(userA);
  });

  it('returns 404 for deleted message and contact routes', async () => {
    await request(app.getHttpServer()).get('/api/messages').expect(404);
    await request(app.getHttpServer()).get('/api/contact').expect(404);
    await request(app.getHttpServer()).get('/api/admin/contact').expect(404);
  });

  it('denies notification creation to a non-admin', async () => {
    await request(app.getHttpServer())
      .post('/api/notifications')
      .set('Authorization', 'Bearer user-a')
      .send({
        userId: userA,
        type: 'job_match',
        title: 'Match',
        message: 'Details',
      })
      .expect(403);
  });

  it('allows an admin to create a system notification', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/notifications')
      .set('Authorization', 'Bearer user-a')
      .set('x-test-admin', 'true')
      .send({
        userId: userA,
        type: 'job_match',
        title: 'Match',
        message: 'Details',
      })
      .expect(201);

    expect(response.body.type).toBe('job_match');
  });

  it('rejects unsupported notification types', async () => {
    await request(app.getHttpServer())
      .post('/api/notifications')
      .set('Authorization', 'Bearer user-a')
      .set('x-test-admin', 'true')
      .send({
        userId: userA,
        type: 'message_received',
        title: 'Message',
        message: 'Details',
      })
      .expect(400);
  });
});
