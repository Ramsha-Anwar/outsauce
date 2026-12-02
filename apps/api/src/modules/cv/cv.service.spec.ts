import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AiService } from '../ai/ai.service';
import { SupabaseService } from '../../supabase/supabase.service';
import { CvService, type ParsedCvData } from './cv.service';

/* Fluent Supabase query objects are intentionally dynamic in these Jest mocks. */
/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return */

jest.mock('pdf-parse', () => ({
  PDFParse: jest.fn().mockImplementation(() => ({
    getText: jest.fn().mockResolvedValue({ text: 'Candidate CV text' }),
    destroy: jest.fn().mockResolvedValue(undefined),
  })),
}));

describe('CvService', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const otherUserId = '22222222-2222-4222-8222-222222222222';
  const uploadId = '33333333-3333-4333-8333-333333333333';
  const parsedCv: ParsedCvData = {
    skills: ['React'],
    experience: [
      {
        role: 'Developer',
        company: 'Acme',
        duration: '2 years',
        description: 'Built apps.',
      },
    ],
    education: [{ degree: 'BS', institution: 'University', year: '2020' }],
    contact: { email: null, phone: null, linkedin: null },
    summary: 'Software developer.',
  };
  const cvRecord = {
    id: uploadId,
    user_id: userId,
    storage_path: `${userId}/${uploadId}/resume.pdf`,
    original_filename: 'resume.pdf',
    file_size_bytes: 16,
    parsed_json: null,
    parsing_status: 'pending',
    parsing_error: null,
    auto_filled_profile: false,
    created_at: '2026-12-02T10:00:00.000Z',
  };

  let service: CvService;
  let aiService: { generate: jest.Mock };
  let supabaseService: { getAdminClient: jest.Mock };
  let supabase: any;
  let awaitedResults: Array<{
    data?: unknown;
    error?: unknown;
    count?: number;
  }>;
  let maybeSingleResults: Array<{ data?: unknown; error?: unknown }>;
  let queries: any[];

  const makeQuery = () => {
    const query: any = {};
    for (const method of [
      'select',
      'eq',
      'in',
      'order',
      'range',
      'insert',
      'update',
    ]) {
      query[method] = jest.fn().mockReturnValue(query);
    }
    query.single = jest.fn(() =>
      Promise.resolve(
        maybeSingleResults.shift() ?? { data: null, error: null },
      ),
    );
    query.maybeSingle = jest.fn(() =>
      Promise.resolve(
        maybeSingleResults.shift() ?? { data: null, error: null },
      ),
    );
    query.then = (
      resolve: (value: unknown) => unknown,
      reject: (reason: unknown) => unknown,
    ) =>
      Promise.resolve(
        awaitedResults.shift() ?? { data: null, error: null },
      ).then(resolve, reject);
    queries.push(query);
    return query;
  };

  const validFile = (): Express.Multer.File => {
    const buffer = Buffer.from('%PDF-1.7 test pdf data');
    return {
      fieldname: 'file',
      originalname: 'resume.pdf',
      encoding: '7bit',
      mimetype: 'application/pdf',
      size: buffer.length,
      buffer,
      destination: '',
      filename: 'resume.pdf',
      path: '',
      stream: undefined as never,
    };
  };

  beforeEach(() => {
    awaitedResults = [];
    maybeSingleResults = [];
    queries = [];
    const uploadedPdf = Buffer.from('%PDF-1.7 test pdf data');
    const storageBucket = {
      upload: jest
        .fn()
        .mockResolvedValue({ data: { path: 'storage-path' }, error: null }),
      download: jest.fn().mockResolvedValue({
        data: new Blob([uploadedPdf], { type: 'application/pdf' }),
        error: null,
      }),
      remove: jest.fn().mockResolvedValue({ data: [], error: null }),
    };
    supabase = {
      from: jest.fn().mockImplementation(() => makeQuery()),
      storage: { from: jest.fn().mockReturnValue(storageBucket) },
    };
    supabaseService = { getAdminClient: jest.fn().mockReturnValue(supabase) };
    aiService = {
      generate: jest.fn().mockResolvedValue(JSON.stringify(parsedCv)),
    };
    service = new CvService(
      supabaseService as unknown as SupabaseService,
      aiService as unknown as AiService,
    );
  });

  it('uploads a valid PDF and creates a pending upload record', async () => {
    awaitedResults.push({ data: null, error: null });
    const result = await service.uploadCv(validFile(), userId);

    expect(result).toMatchObject({
      filename: 'resume.pdf',
      fileSize: validFile().buffer.length,
      status: 'pending',
    });
    expect(result.uploadId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(supabase.storage.from).toHaveBeenCalledWith('cv-uploads');
    expect(supabase.storage.from().upload).toHaveBeenCalledWith(
      `${userId}/${result.uploadId}/resume.pdf`,
      validFile().buffer,
      expect.objectContaining({ contentType: 'application/pdf' }),
    );
    expect(queries[0].insert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: userId,
        parsing_status: 'pending',
      }),
    );
  });

  it('rejects a non-PDF MIME type or extension', async () => {
    const file = validFile();
    file.mimetype = 'text/plain';
    await expect(service.uploadCv(file, userId)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects files larger than 5MB', async () => {
    const file = validFile();
    file.buffer = Buffer.concat([file.buffer, Buffer.alloc(5 * 1024 * 1024)]);
    await expect(service.uploadCv(file, userId)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects a PDF extension with invalid magic bytes', async () => {
    const file = validFile();
    file.buffer = Buffer.from('NOT A PDF');
    await expect(service.uploadCv(file, userId)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('extracts, validates, and persists CV data', async () => {
    maybeSingleResults.push({ data: cvRecord, error: null });
    awaitedResults.push(
      { data: null, error: null },
      { data: null, error: null },
      { data: null, error: null },
    );

    const result = await service.parseCv(uploadId, userId, false);

    expect(aiService.generate).toHaveBeenCalledWith(
      expect.objectContaining({
        responseFormat: 'json',
        prompt: expect.stringContaining('Candidate CV text'),
      }),
    );
    expect(result).toEqual({
      uploadId,
      status: 'completed',
      parsedData: parsedCv,
      autoFilledProfile: false,
    });
    expect(queries[2].update).toHaveBeenCalledWith(
      expect.objectContaining({
        parsing_status: 'completed',
        parsed_json: parsedCv,
      }),
    );
  });

  it('rejects parsing another user’s upload before downloading it', async () => {
    maybeSingleResults.push({
      data: { ...cvRecord, user_id: otherUserId },
      error: null,
    });
    await expect(
      service.parseCv(uploadId, userId, true),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(supabase.storage.from().download).not.toHaveBeenCalled();
    expect(queries).toHaveLength(1);
  });

  it('rejects a stored path outside the owner and upload prefix', async () => {
    maybeSingleResults.push({
      data: {
        ...cvRecord,
        storage_path: `${otherUserId}/${uploadId}/resume.pdf`,
      },
      error: null,
    });
    await expect(
      service.parseCv(uploadId, userId, false),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(supabase.storage.from().download).not.toHaveBeenCalled();
  });

  it('marks the upload failed and returns 400 for malformed AI JSON', async () => {
    maybeSingleResults.push({ data: cvRecord, error: null });
    awaitedResults.push(
      { data: null, error: null },
      { data: null, error: null },
    );
    aiService.generate.mockResolvedValue('not json');

    await expect(
      service.parseCv(uploadId, userId, false),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(queries[2].update).toHaveBeenCalledWith(
      expect.objectContaining({
        parsing_status: 'failed',
      }),
    );
  });

  it('re-checks ownership immediately before auto-filling the profile', async () => {
    maybeSingleResults.push(
      { data: cvRecord, error: null },
      { data: { user_id: otherUserId }, error: null },
    );
    awaitedResults.push(
      { data: null, error: null },
      { data: null, error: null },
    );

    await expect(
      service.parseCv(uploadId, userId, true),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(supabase.from).toHaveBeenCalledTimes(4);
    expect(
      supabase.from.mock.calls.map(([table]: [string]) => table),
    ).not.toContain('profiles');
  });

  it('returns a user-scoped paginated upload list', async () => {
    awaitedResults.push({ data: [cvRecord], count: 1, error: null });
    const result = await service.getUserUploads(userId, 2, 10);

    expect(result).toMatchObject({ totalCount: 1, page: 2, pageSize: 10 });
    expect(queries[0].eq).toHaveBeenCalledWith('user_id', userId);
    expect(queries[0].range).toHaveBeenCalledWith(10, 19);
  });
});
