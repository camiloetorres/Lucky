import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsInt, IsNumber, IsOptional, IsString, Max, Min, ValidateNested } from 'class-validator';
import type { User } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { LessonsService } from './lessons.service';

class ExerciseResultInput {
  @IsString()
  exerciseId!: string;

  @IsBoolean()
  isCorrect!: boolean;

  @IsOptional()
  response?: unknown;

  /** Solo para ejercicios SPEAK: precisión devuelta por Whisper. */
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  accuracy?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  responseMs?: number;
}

class CompleteLessonDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExerciseResultInput)
  results!: ExerciseResultInput[];
}

@Controller('lessons')
@UseGuards(JwtAuthGuard)
export class LessonsController {
  constructor(private readonly lessons: LessonsService) {}

  @Get('reviews/due')
  due(@CurrentUser() user: User) {
    return this.lessons.dueReviews(user.id);
  }

  @Get(':id')
  get(@CurrentUser() user: User, @Param('id') id: string) {
    return this.lessons.getLesson(user, id);
  }

  @Post(':id/complete')
  complete(@CurrentUser() user: User, @Param('id') id: string, @Body() dto: CompleteLessonDto) {
    return this.lessons.complete(user, id, dto.results);
  }
}
