import {
  ExecutionContext,
  INestApplication,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { SupabaseAuthGuard } from '../src/common/guards/supabase-auth.guard';
import { EmployerService } from '../src/modules/employer/employer.service';

const candidateId = '33333333-3333-4333-8333-333333333333';
const employerService = {
  searchCandidates: jest.fn().mockResolvedValue({
    candidates: [
      {
        id: candidateId,
        name: 'A Candidate',
        match_score: 91,
        top_skills: ['React'],
        is_discoverable: true,
      },
    ],
    totalCount: 1,
    page: 1,
    pageSize: 10,
  }),
  getCandidate: jest.fn((_: string, id: string) =>
    id === candidateId
      ? Promise.resolve({
          id: candidateId,
          name: 'A Candidate',
          is_discoverable: true,
          email: 'candidate@example.test',
          contact: { email: 'candidate@example.test' },
        })
      : Promise.reject(new NotFoundException('Candidate profile not found.')),
  ),
};

describe('Employer candidate endpoints (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(SupabaseAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<{
            headers: { authorization?: string };
            user?: { id: string };
          }>();
          if (!req.headers.authorization) throw new UnauthorizedException();
          req.user = { id: '11111111-1111-4111-8111-111111111111' };
          return true;
        },
      })
      .overrideProvider(EmployerService)
      .useValue(employerService)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => app.close());

  it('returns paginated candidate results for an authenticated search', async () => {
    const response = await request(app.getHttpServer())
      .get(
        '/api/employers/search-candidates?q=React&skills=React&page=1&pageSize=10',
      )
      .set('Authorization', 'Bearer test-token')
      .expect(200);
    expect(response.body).toMatchObject({
      candidates: [{ match_score: 91 }],
      totalCount: 1,
      page: 1,
      pageSize: 10,
    });
  });

  it('returns a discoverable candidate detail with contact fields', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/employers/candidates/${candidateId}`)
      .set('Authorization', 'Bearer test-token')
      .expect(200);
    expect(response.body).toMatchObject({
      is_discoverable: true,
      contact: { email: 'candidate@example.test' },
    });
  });

  it('does not return an undiscoverable candidate profile', async () => {
    await request(app.getHttpServer())
      .get('/api/employers/candidates/44444444-4444-4444-8444-444444444444')
      .set('Authorization', 'Bearer test-token')
      .expect(404);
  });

  it('rejects unauthenticated search and detail requests', async () => {
    await request(app.getHttpServer())
      .get('/api/employers/search-candidates')
      .expect(401);
    await request(app.getHttpServer())
      .get(`/api/employers/candidates/${candidateId}`)
      .expect(401);
  });
});
