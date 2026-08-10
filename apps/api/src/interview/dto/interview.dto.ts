import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class StartInterviewDto {
  /** Sesión anónima de onboarding. La entrevista pasa antes del registro. */
  @IsString()
  sessionId!: string;

  /** Tutor elegido. Si no viene, arranca Lucky, el de la marca. */
  @IsOptional()
  @IsString()
  tutorSlug?: string;
}

export class InterviewMessageDto {
  @IsString()
  @MinLength(1)
  /** El reconocimiento de voz puede soltar parrafadas; 2000 es de sobra. */
  @MaxLength(2000)
  content!: string;

  /** URL del audio del usuario cuando el turno vino por voz. */
  @IsOptional()
  @IsString()
  audioUrl?: string;
}
