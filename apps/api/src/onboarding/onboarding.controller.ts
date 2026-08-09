import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import {
  CreateSessionDto,
  DeclareLevelDto,
  UpdateGoalDto,
  UpdateInterestsDto,
} from './dto/onboarding.dto';
import { OnboardingService } from './onboarding.service';

@Controller()
export class OnboardingController {
  constructor(private readonly onboarding: OnboardingService) {}

  /** Catálogo de intereses para el paso [3]. */
  @Get('interests')
  listInterests() {
    return this.onboarding.listInterests();
  }

  @Post('onboarding/session')
  async create(@Body() dto: CreateSessionDto) {
    const session = await this.onboarding.createSession(dto.timezone);
    return { sessionId: session.id, step: session.step };
  }

  /** Permite reconstruir el estado si el usuario refresca la página. */
  @Get('onboarding/session/:id')
  get(@Param('id') id: string) {
    return this.onboarding.getSession(id);
  }

  @Patch('onboarding/session/:id/goal')
  updateGoal(@Param('id') id: string, @Body() dto: UpdateGoalDto) {
    return this.onboarding.updateGoal(id, dto);
  }

  @Patch('onboarding/session/:id/interests')
  updateInterests(@Param('id') id: string, @Body() dto: UpdateInterestsDto) {
    return this.onboarding.updateInterests(id, dto);
  }

  @Patch('onboarding/session/:id/level')
  declareLevel(@Param('id') id: string, @Body() dto: DeclareLevelDto) {
    return this.onboarding.declareLevel(id, dto);
  }
}
