import { ExamTarget } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class StartSpeakingDto {
  /** Sesión anónima, cuando la prueba corre dentro del onboarding. */
  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsOptional()
  @IsString()
  tutorSlug?: string;
}

export class SpeakingMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  content!: string;

  @IsOptional()
  @IsString()
  audioUrl?: string;
}

export class ScoreSpeakingDto {
  @IsOptional()
  @IsEnum(ExamTarget)
  examTarget?: ExamTarget;
}
