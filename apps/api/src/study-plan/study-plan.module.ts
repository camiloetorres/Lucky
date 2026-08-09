import { Module } from '@nestjs/common';
import { ConversationsModule } from '../conversations/conversations.module';
import { LessonSessionService } from './lesson-session.service';
import { StudyPlanController } from './study-plan.controller';
import { StudyPlanService } from './study-plan.service';

@Module({
  imports: [ConversationsModule],
  controllers: [StudyPlanController],
  providers: [StudyPlanService, LessonSessionService],
  exports: [StudyPlanService],
})
export class StudyPlanModule {}
