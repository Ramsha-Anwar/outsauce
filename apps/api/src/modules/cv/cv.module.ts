import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { AiModule } from '../ai/ai.module';
import { SupabaseModule } from '../../supabase/supabase.module';
import { MAX_CV_FILE_SIZE } from './dto/upload-cv.dto';
import { CvController } from './cv.controller';
import { CvService } from './cv.service';

@Module({
  imports: [
    AiModule,
    SupabaseModule,
    MulterModule.register({
      storage: memoryStorage(),
      limits: { fileSize: MAX_CV_FILE_SIZE },
    }),
  ],
  controllers: [CvController],
  providers: [CvService],
})
export class CvModule {}
