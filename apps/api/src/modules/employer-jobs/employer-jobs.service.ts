import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../../supabase/supabase.service';
import type { CreateJobInput, UpdateJobInput } from './create-job.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { PDFParse } from 'pdf-parse';

const OWNER_FIELDS =
  'id,source_key,external_id,source_url,title,company_name,location,description_excerpt,description,work_mode,employment_type,seniority,categories,status,published_at,apply_url,job_type,employer_id,contact_email,is_active,last_seen_at,created_at,updated_at';

@Injectable()
export class EmployerJobsService {
  private readonly logger = new Logger(EmployerJobsService.name);
  constructor(
    private readonly supabase: SupabaseService,
    private readonly config: ConfigService,
    private readonly notifications?: NotificationsService,
  ) {}

  private client() {
    return this.supabase.getAdminClient();
  }

  async parseDescription(file: Express.Multer.File | undefined) {
    if (!file || file.mimetype !== 'application/pdf' && !file.originalname.toLowerCase().endsWith('.pdf'))
      throw new BadRequestException('Upload a PDF job description.');
    if (file.size > 10 * 1024 * 1024)
      throw new BadRequestException('The job description PDF must be 10 MB or smaller.');
    const parser = new PDFParse({ data: file.buffer ?? new Uint8Array() });
    try {
      const result = await parser.getText();
      const text = result.text.trim();
      if (!text) throw new BadRequestException('No readable text was found in that PDF.');
      return { text: text.slice(0, 20000) };
    } finally {
      await parser.destroy();
    }
  }

  async create(userId: string, input: CreateJobInput) {
    const origin = (
      this.config.get<string>('PUBLIC_WEB_URL') ?? 'http://localhost:3000'
    ).replace(/\/$/, '');
    const { data: id, error } = (await this.client().rpc(
      'create_employer_opportunity',
      {
        p_employer_id: userId,
        p_source_url: `${origin}/opportunities/direct`,
        p_title: input.title,
        p_company_name: input.company_name,
        p_description: input.description,
        p_location: input.location ?? null,
        p_work_mode: input.work_mode,
        p_employment_type: input.employment_type,
        p_contact_email: input.contact_email ?? null,
        p_apply_url: input.apply_url ?? null,
        p_seniority: input.seniority ?? null,
        p_categories: input.categories,
      },
    )) as unknown as { data: string | null; error: { message: string } | null };
    if (error) {
      if (error.message.includes('EMPLOYER_DAILY_POST_LIMIT'))
        throw new HttpException('Maximum 5 new job posts per UTC day.', 429);
      if (error.message.includes('EMPLOYER_ROLE_REQUIRED'))
        throw new ForbiddenException('Employer account required');
      throw new InternalServerErrorException('Could not create job post');
    }
    const { data, error: fetchError } = (await this.client()
      .from('opportunities')
      .select(OWNER_FIELDS)
      .eq('id', id)
      .eq('employer_id', userId)
      .single()) as unknown as {
      data: Record<string, unknown> | null;
      error: { message: string } | null;
    };
    if (fetchError || !data)
      throw new InternalServerErrorException(
        'Job was created but could not be loaded',
      );

    if (this.notifications) {
      try {
        const { data: admins, error: adminsError } = await this.client()
          .from('profiles')
          .select('id')
          .eq('is_admin', true);
        if (adminsError) throw new Error(adminsError.message);
        await Promise.all(
          (admins ?? []).map((admin) =>
            this.notifications!.create({
              userId: admin.id,
              type: 'system_alert',
              title: 'New employer job posted',
              message: `${String(data.title ?? 'A new job')} was posted by an employer.`,
              link: '/admin',
            }),
          ),
        );
      } catch (notificationError) {
        this.logger.warn(
          `Could not notify admins about new job ${String(data.id)}: ${notificationError instanceof Error ? notificationError.message : String(notificationError)}`,
        );
      }
    }
    return data;
  }

  async list(userId: string, page = 1, pageSize = 20) {
    await this.client().rpc('mark_stale_employer_opportunities');
    const size = Math.min(100, Math.max(1, pageSize));
    const currentPage = Math.max(1, page);
    const { data, count, error } = await this.client()
      .from('opportunities')
      .select(OWNER_FIELDS, { count: 'exact' })
      .eq('employer_id', userId)
      .eq('job_type', 'employer_posted')
      .order('created_at', { ascending: false })
      .range((currentPage - 1) * size, currentPage * size - 1);
    if (error)
      throw new InternalServerErrorException('Could not load employer jobs');
    return {
      items: data ?? [],
      totalCount: count ?? 0,
      page: currentPage,
      pageSize: size,
    };
  }

  async update(userId: string, id: string, input: UpdateJobInput) {
    const client = this.client();
    const { data: existing, error: findError } = (await client
      .from('opportunities')
      .select(OWNER_FIELDS)
      .eq('id', id)
      .eq('employer_id', userId)
      .eq('job_type', 'employer_posted')
      .maybeSingle()) as unknown as {
      data: { contact_email: string | null; apply_url: string | null } | null;
      error: { message: string } | null;
    };
    if (findError)
      throw new InternalServerErrorException('Could not load job post');
    if (!existing) throw new NotFoundException('Job post not found');
    const nextEmail =
      input.contact_email === undefined
        ? existing.contact_email
        : input.contact_email;
    const nextUrl =
      input.apply_url === undefined ? existing.apply_url : input.apply_url;
    if (!nextEmail && !nextUrl)
      throw new BadRequestException('A contact email or apply URL is required');
    const patch: Record<string, unknown> = {
      status: 'open',
      is_active: true,
      last_seen_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const mapping: Record<string, string> = {
      title: 'title',
      company_name: 'company_name',
      description: 'description',
      location: 'location',
      work_mode: 'work_mode',
      employment_type: 'employment_type',
      seniority: 'seniority',
      categories: 'categories',
      contact_email: 'contact_email',
      apply_url: 'apply_url',
    };
    for (const [key, column] of Object.entries(mapping))
      if (input[key as keyof UpdateJobInput] !== undefined)
        patch[column] = input[key as keyof UpdateJobInput];
    if (input.description !== undefined)
      patch.description_excerpt = input.description.slice(0, 1000);
    const { data, error } = (await client
      .from('opportunities')
      .update(patch)
      .eq('id', id)
      .eq('employer_id', userId)
      .eq('job_type', 'employer_posted')
      .select(OWNER_FIELDS)
      .maybeSingle()) as unknown as {
      data: Record<string, unknown> | null;
      error: { message: string } | null;
    };
    if (error)
      throw new InternalServerErrorException('Could not update job post');
    if (!data) throw new NotFoundException('Job post not found');
    return data;
  }

  async remove(userId: string, id: string): Promise<void> {
    const { data, error } = (await this.client()
      .from('opportunities')
      .update({
        is_active: false,
        status: 'closed',
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('employer_id', userId)
      .eq('job_type', 'employer_posted')
      .select('id')
      .maybeSingle()) as unknown as {
      data: { id: string } | null;
      error: { message: string } | null;
    };
    if (error)
      throw new InternalServerErrorException('Could not close job post');
    if (!data) throw new NotFoundException('Job post not found');
  }
}
