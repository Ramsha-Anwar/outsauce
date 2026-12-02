import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import type { User } from '@supabase/supabase-js';
import type { Express } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { extname } from 'node:path';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SupabaseAuthGuard } from '../../common/guards/supabase-auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CV_MIME_TYPE, MAX_CV_FILE_SIZE } from './dto/upload-cv.dto';
import { parseCvSchema, type ParseCvDto } from './dto/parse-cv.dto';
import { CvService } from './cv.service';
import { CvMulterExceptionFilter } from './cv-multer-exception.filter';

@Controller('cv')
@UseGuards(SupabaseAuthGuard)
export class CvController {
  constructor(private readonly cvService: CvService) {}

  @Post('upload')
  @UseFilters(CvMulterExceptionFilter)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_CV_FILE_SIZE },
      fileFilter: (_request, file, callback) => {
        if (
          file.mimetype !== CV_MIME_TYPE ||
          extname(file.originalname).toLowerCase() !== '.pdf'
        ) {
          callback(
            new BadRequestException('Only PDF files are accepted.'),
            false,
          );
          return;
        }
        callback(null, true);
      },
    }),
  )
  upload(
    @CurrentUser() user: User,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.cvService.uploadCv(file, user.id);
  }

  @Post('parse')
  @HttpCode(HttpStatus.OK)
  parse(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(parseCvSchema)) input: ParseCvDto,
  ) {
    return this.cvService.parseCv(
      input.uploadId,
      user.id,
      input.autoFillProfile,
    );
  }

  @Get('uploads')
  getUploads(
    @CurrentUser() user: User,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.cvService.getUserUploads(
      user.id,
      Math.max(1, Number.parseInt(page ?? '1', 10) || 1),
      Math.max(1, Number.parseInt(pageSize ?? '10', 10) || 10),
    );
  }
}
