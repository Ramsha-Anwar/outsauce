import { Controller, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import type { User } from '@supabase/supabase-js';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SupabaseAuthGuard } from '../../common/guards/supabase-auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { EmployerService } from './employer.service';
import {
  searchCandidatesSchema,
  type SearchCandidatesDto,
} from './dto/search-candidates.dto';

@Controller('employers')
@UseGuards(SupabaseAuthGuard)
export class EmployerController {
  constructor(private readonly employerService: EmployerService) {}

  @Get('search-candidates')
  searchCandidates(
    @CurrentUser() user: User,
    @Query(new ZodValidationPipe(searchCandidatesSchema))
    filters: SearchCandidatesDto,
  ) {
    return this.employerService.searchCandidates(user.id, filters);
  }

  @Get('candidates/:id')
  getCandidate(@CurrentUser() user: User, @Param('id') id: string) {
    return this.employerService.getCandidate(user.id, id);
  }

  @Post('candidates/:id/shortlist')
  shortlistCandidate(
    @CurrentUser() user: User,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.employerService.shortlistCandidate(user.id, id);
  }
}
