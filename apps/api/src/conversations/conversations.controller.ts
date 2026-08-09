import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import type { User } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { ConversationsService } from './conversations.service';

class StartConversationDto {
  /** Si nace de una lección de tipo CONVERSATION. */
  @IsOptional()
  @IsString()
  lessonId?: string;
}

class SendMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  content!: string;

  /** Si el turno vino por voz: audio del usuario ya subido. */
  @IsOptional()
  @IsString()
  audioUrl?: string;
}

@Controller('conversations')
@UseGuards(JwtAuthGuard)
export class ConversationsController {
  constructor(private readonly conversations: ConversationsService) {}

  @Get()
  list(@CurrentUser() user: User) {
    return this.conversations.listForUser(user.id);
  }

  @Post()
  start(@CurrentUser() user: User, @Body() dto: StartConversationDto) {
    return this.conversations.start(user, dto.lessonId);
  }

  /** Mis errores más frecuentes. */
  @Get('stats/errors')
  errorStats(@CurrentUser() user: User) {
    return this.conversations.errorStats(user.id);
  }

  @Get(':id/messages')
  messages(@CurrentUser() user: User, @Param('id') id: string) {
    return this.conversations.getMessages(user, id);
  }

  @Post(':id/messages')
  send(@CurrentUser() user: User, @Param('id') id: string, @Body() dto: SendMessageDto) {
    return this.conversations.sendMessage(user, id, dto.content, dto.audioUrl);
  }
}
