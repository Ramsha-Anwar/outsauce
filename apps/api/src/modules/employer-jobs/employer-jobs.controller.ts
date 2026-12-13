import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SupabaseAuthGuard } from '../../common/guards/supabase-auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { createJobSchema, updateJobSchema } from './create-job.dto';
import type { CreateJobInput, UpdateJobInput } from './create-job.dto';
import { EmployerRoleGuard } from './employer-role.guard';
import { EmployerJobsService } from './employer-jobs.service';

@Controller('employers/jobs')
@UseGuards(SupabaseAuthGuard, EmployerRoleGuard)
export class EmployerJobsController {
  constructor(private readonly service: EmployerJobsService) {}

  @Post('parse-description')
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_request, file, callback) => {
      const allowed = file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf');
      callback(allowed ? null : new Error('Only PDF documents are supported.'), allowed);
    },
  }))
  parseDescription(@UploadedFile() file: Express.Multer.File | undefined) {
    return this.service.parseDescription(file);
  }

  @Post()
  create(
    @CurrentUser() user: { id: string },
    @Body(new ZodValidationPipe(createJobSchema)) body: CreateJobInput,
  ) {
    return this.service.create(user.id, body);
  }

  @Get()
  list(
    @CurrentUser() user: { id: string },
    @Query('page') page?: string,
    @Query('page_size') pageSize?: string,
  ) {
    return this.service.list(
      user.id,
      Number(page) || 1,
      Number(pageSize) || 20,
    );
  }

  @Patch(':id')
  update(
    @CurrentUser() user: { id: string },
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updateJobSchema)) body: UpdateJobInput,
  ) {
    return this.service.update(user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentUser() user: { id: string },
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.service.remove(user.id, id);
  }
}
