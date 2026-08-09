import { Module } from '@nestjs/common';
import { ClaudeService } from './claude.service';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';

@Module({
  controllers: [ConversationsController],
  providers: [ConversationsService, ClaudeService],
  exports: [ConversationsService, ClaudeService],
})
export class ConversationsModule {}
