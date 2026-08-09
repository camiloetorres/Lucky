import { Module } from '@nestjs/common';
import { LearningPathModule } from '../learning-path/learning-path.module';
import { ProgressModule } from '../progress/progress.module';
import { TutorsModule } from '../tutors/tutors.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [TutorsModule, LearningPathModule, ProgressModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
