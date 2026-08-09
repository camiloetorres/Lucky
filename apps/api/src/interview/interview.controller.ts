import { Body, Controller, Param, Post } from '@nestjs/common';
import { InterviewMessageDto, StartInterviewDto } from './dto/interview.dto';
import { InterviewService } from './interview.service';

/**
 * Entrevista inicial con el tutor. Corre antes del registro, sobre la sesión
 * anónima de onboarding: por eso ninguna ruta lleva guard.
 */
@Controller('interview')
export class InterviewController {
  constructor(private readonly interview: InterviewService) {}

  @Post('start')
  start(@Body() dto: StartInterviewDto) {
    return this.interview.start(dto.sessionId, dto.tutorSlug);
  }

  @Post(':conversationId/message')
  sendMessage(
    @Param('conversationId') conversationId: string,
    @Body() dto: InterviewMessageDto,
  ) {
    return this.interview.sendMessage(conversationId, dto.content, dto.audioUrl);
  }

  /** Cierra la entrevista y vuelca lo aprendido en la sesión de onboarding. */
  @Post(':conversationId/finish')
  finish(@Param('conversationId') conversationId: string) {
    return this.interview.finish(conversationId);
  }
}
