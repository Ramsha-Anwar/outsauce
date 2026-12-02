import { HttpException } from '@nestjs/common';
import { createJobSchema } from './create-job.dto';
import { EmployerJobsService } from './employer-jobs.service';

const valid = {
  title: 'Engineer',
  company_name: 'Outsauce',
  description: 'Build product',
  contact_email: 'jobs@example.test',
};

describe('EmployerJobsService and validation', () => {
  it('rejects a post without valid email or application URL', () => {
    expect(
      createJobSchema.safeParse({ ...valid, contact_email: undefined }).success,
    ).toBe(false);
    expect(
      createJobSchema.safeParse({ ...valid, contact_email: 'bad' }).success,
    ).toBe(false);
  });

  it('accepts either email or HTTP(S) application URL', () => {
    expect(
      createJobSchema.safeParse({
        ...valid,
        contact_email: undefined,
        apply_url: 'https://jobs.example.test/apply',
      }).success,
    ).toBe(true);
    expect(
      createJobSchema.safeParse({ ...valid, apply_url: 'javascript:alert(1)' })
        .success,
    ).toBe(false);
  });

  it('maps the atomic database daily limit to HTTP 429', async () => {
    const client = {
      rpc: jest
        .fn()
        .mockResolvedValue({
          data: null,
          error: { message: 'EMPLOYER_DAILY_POST_LIMIT' },
        }),
    };
    const service = new EmployerJobsService(
      { getAdminClient: () => client } as any,
      { get: () => 'https://app.example.test' } as any,
    );
    await expect(
      service.create('employer-id', valid as any),
    ).rejects.toBeInstanceOf(HttpException);
    await expect(
      service.create('employer-id', valid as any),
    ).rejects.toMatchObject({ status: 429 });
  });
});
