import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsPhoneNumber,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class UpdateNotificationsDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(23)
  reminderHour!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(59)
  reminderMinute?: number;

  @IsOptional()
  @IsString()
  timezone?: string;

  @IsOptional()
  @IsBoolean()
  pushEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  emailEnabled?: boolean;

  /** Opt-in explícito y separado. Ver users.service.ts. */
  @IsOptional()
  @IsBoolean()
  whatsappEnabled?: boolean;

  @IsOptional()
  @IsPhoneNumber(undefined, { message: 'El teléfono debe incluir el código de país (+57...)' })
  whatsappPhone?: string;
}

export class SelectTutorDto {
  @IsString()
  tutorId!: string;
}
