import path from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthModule } from './auth/auth.module';
import { ConversationsModule } from './conversations/conversations.module';
import { HealthController } from './health/health.controller';
import { InterviewModule } from './interview/interview.module';
import { LearningPathModule } from './learning-path/learning-path.module';
import { LessonsModule } from './lessons/lessons.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OnboardingModule } from './onboarding/onboarding.module';
import { PlacementModule } from './placement/placement.module';
import { PrismaModule } from './prisma/prisma.module';
import { GameModule } from './game/game.module';
import { ProgressModule } from './progress/progress.module';
import { SpeakingModule } from './speaking/speaking.module';
import { StudyPlanModule } from './study-plan/study-plan.module';
import { TutorsModule } from './tutors/tutors.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // El .env vive en la raíz del monorepo, compartido con Prisma y la web.
      envFilePath: path.join(__dirname, '..', '..', '..', '.env'),
    }),
    // Los recordatorios de WhatsApp corren cada hora (ver RemindersService).
    ScheduleModule.forRoot(),
    PrismaModule,

    // Onboarding: entrevista con el tutor → test adaptativo → prueba oral
    OnboardingModule,
    InterviewModule,
    PlacementModule,
    SpeakingModule,

    // Cuenta y personalización
    AuthModule,
    UsersModule,
    TutorsModule,
    LearningPathModule,
    StudyPlanModule,

    // Aprendizaje
    LessonsModule,
    ConversationsModule,
    ProgressModule,
    GameModule,
    NotificationsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
