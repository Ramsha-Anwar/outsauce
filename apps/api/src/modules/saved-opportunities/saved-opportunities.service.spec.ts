import { ForbiddenException } from '@nestjs/common';
import { SavedOpportunitiesService } from './saved-opportunities.service';

function chain(result: unknown) {
  const builder: any = {};
  for (const method of [
    'select',
    'eq',
    'in',
    'limit',
    'order',
    'range',
    'upsert',
  ])
    builder[method] = jest.fn(() => builder);
  builder.maybeSingle = jest.fn().mockResolvedValue(result);
  builder.then = (resolve: (value: unknown) => unknown) =>
    Promise.resolve(result).then(resolve);
  return builder;
}

describe('SavedOpportunitiesService', () => {
  it('makes duplicate saves idempotent with caller-owned insert data', async () => {
    const opportunity = chain({
      data: { id: 'job-id', is_active: true, status: 'open' },
      error: null,
    });
    const saved = chain({ data: null, error: null });
    const client = {
      from: jest.fn((table: string) =>
        table === 'opportunities' ? opportunity : saved,
      ),
    };
    const service = new SavedOpportunitiesService({
      getAdminClient: () => client,
    } as any);
    await expect(service.save('user-a', 'job-id')).resolves.toEqual({
      created: false,
    });
    expect(saved.upsert).toHaveBeenCalledWith(
      { user_id: 'user-a', opportunity_id: 'job-id' },
      { onConflict: 'user_id,opportunity_id', ignoreDuplicates: true },
    );
  });

  it('returns 403 when asked to remove another user’s saved relation', async () => {
    const deleted = chain({ data: null, error: null, count: 0 });
    deleted.delete = jest.fn(() => deleted);
    const foreign = chain({ data: { id: 'save-id' }, error: null });
    const client = { from: jest.fn(() => clientTable) };
    let calls = 0;
    const clientTable = { ...deleted } as any;
    client.from = jest.fn(() => (++calls === 1 ? deleted : foreign));
    const service = new SavedOpportunitiesService({
      getAdminClient: () => client,
    } as any);
    await expect(service.unsave('user-a', 'job-id')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(deleted.eq).toHaveBeenCalledWith('user_id', 'user-a');
  });
});
