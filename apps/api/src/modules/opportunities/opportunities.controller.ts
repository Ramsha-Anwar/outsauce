import {
  Body,
  Controller,
  Get,
  UnauthorizedException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SupabaseAuthGuard } from '../../common/guards/supabase-auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { syncOpportunitiesSchema } from './dto/opportunities.dto';
import type { SyncOpportunitiesInput } from './dto/opportunities.dto';
import { OpportunitiesService } from './opportunities.service';
import type { OpportunityStatus } from '@outsauce/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SavedOpportunitiesService } from '../saved-opportunities/saved-opportunities.service';

@Controller('opportunities')
export class OpportunitiesController {
  constructor(
    private readonly service: OpportunitiesService,
    private readonly savedService: SavedOpportunitiesService,
  ) {}

  @Post('sync')
  @UseGuards(SupabaseAuthGuard)
  sync(
    @CurrentUser() user: { id: string },
    @Body(new ZodValidationPipe(syncOpportunitiesSchema))
    input: SyncOpportunitiesInput,
  ) {
    return this.service.sync(input.sourceKey, input.criteria, user.id);
  }

  @Post('sync-all')
  syncAll(@Req() req: { headers: Record<string, string | string[] | undefined> }) {
    const syncSecret = process.env.N8N_SYNC_SECRET;
    if (!syncSecret || req.headers['x-api-key'] !== syncSecret) {
      throw new UnauthorizedException();
    }
    return this.service.syncAllSources();
  }

  @Get('ranked')
  @UseGuards(SupabaseAuthGuard)
  getRanked(
    @CurrentUser() user: { id: string },
    @Query('source_key') sourceKey?: string,
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('min_match_score') minMatchScore?: string,
    @Query('page') page?: string,
    @Query('page_size') pageSize?: string,
  ) {
    const filters = {
      sourceKey,
      status: status as OpportunityStatus | undefined,
      q,
      minMatchScore: minMatchScore !== undefined && Number.isFinite(Number(minMatchScore))
        ? Math.min(100, Math.max(0, Number(minMatchScore)))
        : undefined,
      page: page ? parseInt(page, 10) || 1 : 1,
      pageSize: pageSize ? parseInt(pageSize, 10) || 20 : 20,
    };

    return this.service.getRankedOpportunities(user.id, filters);
  }

  @Get()
  @UseGuards(SupabaseAuthGuard)
  list(
    @Query('source_key') sourceKey?: string,
    @Query('status') status?: string,
    @Query('remote_region') remoteRegion?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('page_size') pageSize?: string,
  ) {
    return this.service.list({
      sourceKey,
      status: status as OpportunityStatus | undefined,
      remoteRegion,
      q,
      page: page ? parseInt(page, 10) || 1 : 1,
      pageSize: pageSize ? parseInt(pageSize, 10) || 20 : 20,
    });
  }

  @Get('saved')
  @UseGuards(SupabaseAuthGuard)
  getSaved(
    @CurrentUser() user: { id: string },
    @Query('page') page?: string,
    @Query('page_size') pageSize?: string,
  ) {
    return this.savedService.getSaved(
      user.id,
      Number(page) || 1,
      Number(pageSize) || 20,
    );
  }

  @Get(':id')
  @UseGuards(SupabaseAuthGuard)
  getById(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.getById(id);
  }
}
