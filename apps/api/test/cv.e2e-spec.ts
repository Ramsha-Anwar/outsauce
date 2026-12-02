import {
  ExecutionContext,
  ForbiddenException,
  INestApplication,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import type { Request } from 'express';
import { AppModule } from '../src/app.module';
import { SupabaseAuthGuard } from '../src/common/guards/supabase-auth.guard';
import { CvService } from '../src/modules/cv/cv.service';

const userA = '11111111-1111-4111-8111-111111111111';
const userB = '22222222-2222-4222-8222-222222222222';
const uploadA = '33333333-3333-4333-8333-333333333333';
const uploadB = '44444444-4444-4444-8444-444444444444';

describe('CV API (e2e)', () => {
  let app: INestApplication<App>;
  const cvService = {
    uploadCv: jest.fn().mockResolvedValue({
      uploadId: uploadA,
      storagePath: `${userA}/${uploadA}/resume.pdf`,
      filename: 'resume.pdf',
      fileSize: 24,
      status: 'pending',
    }),
    parseCv: jest.fn((id: string, userId: string) => {
      if (id === uploadB && userId === userA) {
        return Promise.reject(
          new ForbiddenException('You do not own this CV upload.'),
        );
      }
      return Promise.resolve({
        uploadId: id,
        status: 'completed',
        parsedData: { skills: ['React'] },
        autoFilledProfile: false,
      });
    }),
    getUserUploads: jest
      .fn()
      .mockImplementation((userId: string, page: number, pageSize: number) =>
        Promise.resolve({
          uploads: [{ id: uploadA, owner: userId }],
          totalCount: 1,
          page,
          pageSize,
        }),
      ),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(SupabaseAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const httpRequest = context
            .switchToHttp()
            .getRequest<Request & { user?: { id: string } }>();
          const token = httpRequest.get('Authorization')?.split(' ')[1];
          if (!token) return false;
          httpRequest.user = { id: token === 'user-b' ? userB : userA };
          return true;
        },
      })
      .overrideProvider(CvService)
      .useValue(cvService)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('uploads a PDF and returns the upload contract', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/cv/upload')
      .set('Authorization', 'Bearer user-a')
      .attach('file', Buffer.from('%PDF-1.7 mock document'), {
        filename: 'resume.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);

    expect(response.body).toMatchObject({
      uploadId: uploadA,
      status: 'pending',
    });
    expect(cvService.uploadCv).toHaveBeenCalledWith(
      expect.objectContaining({
        originalname: 'resume.pdf',
        mimetype: 'application/pdf',
      }),
      userA,
    );
  });

  it('rejects an upload above the 5MB limit with 400', async () => {
    await request(app.getHttpServer())
      .post('/api/cv/upload')
      .set('Authorization', 'Bearer user-a')
      .attach('file', Buffer.alloc(5 * 1024 * 1024 + 1, 65), {
        filename: 'resume.pdf',
        contentType: 'application/pdf',
      })
      .expect(400);
  });

  it('parses an owned upload', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/cv/parse')
      .set('Authorization', 'Bearer user-a')
      .send({ uploadId: uploadA })
      .expect(200);

    expect(response.body).toMatchObject({
      uploadId: uploadA,
      status: 'completed',
    });
    expect(cvService.parseCv).toHaveBeenCalledWith(uploadA, userA, false);
  });

  it('returns 403 when User A tries to parse User B’s upload', async () => {
    await request(app.getHttpServer())
      .post('/api/cv/parse')
      .set('Authorization', 'Bearer user-a')
      .send({ uploadId: uploadB })
      .expect(403);
  });

  it('returns an owner-scoped upload list and respects pagination', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/cv/uploads?page=2&pageSize=5')
      .set('Authorization', 'Bearer user-a')
      .expect(200);

    expect(response.body).toMatchObject({
      uploads: [{ owner: userA }],
      totalCount: 1,
      page: 2,
      pageSize: 5,
    });
    expect(cvService.getUserUploads).toHaveBeenCalledWith(userA, 2, 5);
  });
});
