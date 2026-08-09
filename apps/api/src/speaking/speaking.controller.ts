import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import type { User } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import {
  ScoreSpeakingDto,
  SpeakingMessageDto,
  StartSpeakingDto,
} from './dto/speaking.dto';
import { SpeakingService } from './speaking.service';

/**
 * Prueba oral con formato IELTS Speaking. Se usa dentro del onboarding (sin
 * cuenta, colgando de la sesión) y también después, para medir avance: de ahí
 * el guard opcional.
 */
@Controller('speaking')
export class SpeakingController {
  constructor(private readonly speaking: SpeakingService) {}

  @Post('start')
  @UseGuards(OptionalJwtAuthGuard)
  start(@Body() dto: StartSpeakingDto, @CurrentUser() user?: User) {
    return this.speaking.start({
      sessionId: dto.sessionId,
      userId: user?.id,
      tutorSlug: dto.tutorSlug,
    });
  }

  @Post(':conversationId/message')
  sendMessage(
    @Param('conversationId') conversationId: string,
    @Body() dto: SpeakingMessageDto,
  ) {
    return this.speaking.sendMessage(conversationId, dto.content, dto.audioUrl);
  }

  @Post(':conversationId/score')
  score(
    @Param('conversationId') conversationId: string,
    @Body() dto: ScoreSpeakingDto,
  ) {
    return this.speaking.score(conversationId, dto.examTarget);
  }

  /** Evolución de las bandas, para ver si el speaking está mejorando. */
  @Get('history')
  @UseGuards(JwtAuthGuard)
  history(@CurrentUser() user: User) {
    return this.speaking.history(user.id);
  }
}
