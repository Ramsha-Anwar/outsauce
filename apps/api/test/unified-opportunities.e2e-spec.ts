import {
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { SupabaseAuthGuard } from '../src/common/guards/supabase-auth.guard';
import { EmployerRoleGuard } from '../src/modules/employer-jobs/employer-role.guard';
import { EmployerJobsService } from '../src/modules/employer-jobs/employer-jobs.service';
import { SavedOpportunitiesService } from '../src/modules/saved-opportunities/saved-opportunities.service';
import { OpportunitiesService } from '../src/modules/opportunities/opportunities.service';

const jobId = '33333333-3333-4333-8333-333333333333';

describe('Unified employer jobs and seeker saves (e2e)', () => {
  let app: INestApplication<App>;
  const employerJobs = {
    create: jest
      .fn()
      .mockResolvedValue({
        id: jobId,
        job_type: 'employer_posted',
        title: 'React Engineer',
      }),
    list: jest
      .fn()
      .mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 20 }),
    update: jest.fn(),
    remove: jest.fn().mockResolvedValue(undefined),
  };
  const saved = {
    save: jest.fn().mockResolvedValue({ created: true }),
    unsave: jest.fn().mockResolvedValue(undefined),
    getSaved: jest
      .fn()
      .mockResolvedValue({
        items: [{ opportunity: { id: jobId, job_type: 'employer_posted' } }],
        totalCount: 1,
        page: 1,
        pageSize: 20,
      }),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(SupabaseAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context
            .switchToHttp()
            .getRequest<{
              headers: { authorization?: string };
              user?: { id: string };
            }>();
          if (!req.headers.authorization) throw new UnauthorizedException();
          req.user = { id: '11111111-1111-4111-8111-111111111111' };
          return true;
        },
      })
      .overrideGuard(EmployerRoleGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(EmployerJobsService)
      .useValue(employerJobs)
      .overrideProvider(SavedOpportunitiesService)
      .useValue(saved)
      .overrideProvider(OpportunitiesService)
      .useValue({
        list: jest
          .fn()
          .mockResolvedValue({ items: [{ job_type: 'employer_posted' }] }),
      })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => app.close());

  it('creates an employer post through the guarded endpoint', async () => {
    await request(app.getHttpServer())
      .post('/api/employers/jobs')
      .set('Authorization', 'Bearer token')
      .send({
        title: 'React Engineer',
        company_name: 'Acme',
        description: 'Role details',
        contact_email: 'jobs@acme.test',
      })
      .expect(201);
    expect(employerJobs.create).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ title: 'React Engineer' }),
    );
  });

  it('returns direct posts in the unified feed and saved list', async () => {
    await request(app.getHttpServer())
      .get('/api/opportunities')
      .set('Authorization', 'Bearer token')
      .expect(200)
      .expect(({ body }) =>
        expect(body.items[0].job_type).toBe('employer_posted'),
      );
    await request(app.getHttpServer())
      .get('/api/opportunities/saved')
      .set('Authorization', 'Bearer token')
      .expect(200)
      .expect(({ body }) =>
        expect(body.items[0].opportunity.job_type).toBe('employer_posted'),
      );
  });

  it('saves and soft deletes without deleting saved relations', async () => {
    await request(app.getHttpServer())
      .post(`/api/opportunities/${jobId}/save`)
      .set('Authorization', 'Bearer token')
      .expect(201);
    await request(app.getHttpServer())
      .delete(`/api/employers/jobs/${jobId}`)
      .set('Authorization', 'Bearer token')
      .expect(204);
    expect(saved.save).toHaveBeenCalledWith(expect.any(String), jobId);
    expect(employerJobs.remove).toHaveBeenCalledWith(expect.any(String), jobId);
  });

  it('rejects unauthenticated writes', async () => {
    await request(app.getHttpServer())
      .post('/api/employers/jobs')
      .send({})
      .expect(401);
    await request(app.getHttpServer())
      .post(`/api/opportunities/${jobId}/save`)
      .expect(401);
  });
});
