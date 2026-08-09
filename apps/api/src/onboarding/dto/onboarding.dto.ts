import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { GoalReason } from '@prisma/client';

export class CreateSessionDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;
}

export class UpdateGoalDto {
  /** Paso [1]: motivación. */
  @IsEnum(GoalReason)
  reason!: GoalReason;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  reasonOther?: string;

  /** Paso [2]: 5 / 10 / 15 / 30 min — Casual · Constante · Serio · Intenso. */
  @Type(() => Number)
  @IsIn([5, 10, 15, 30])
  dailyMinutesGoal!: number;
}

export class UpdateInterestsDto {
  /** Paso [3]: mínimo 3, máximo 8. El orden importa: el primero es el principal. */
  @IsString({ each: true })
  @ArrayUnique()
  @ArrayMinSize(3, { message: 'Elige al menos 3 intereses' })
  @ArrayMaxSize(8, { message: 'Elige máximo 8 intereses' })
  interestIds!: string[];
}

export class DeclareLevelDto {
  /** Paso [4]: true = "soy principiante", salta el test y va directo a A1. */
  @IsBoolean()
  isBeginner!: boolean;
}
