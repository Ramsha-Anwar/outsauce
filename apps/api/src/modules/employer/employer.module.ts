import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { SupabaseModule } from '../../supabase/supabase.module';
import { EmployerController } from './employer.controller';
import { EmployerService } from './employer.service';

@Module({
  imports: [AiModule, SupabaseModule],
  controllers: [EmployerController],
  providers: [EmployerService],
})
export class EmployerModule {}
