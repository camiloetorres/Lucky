import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';
import { PlacementService } from './placement.service';

class StartPlacementDto {
  @IsOptional()
  @IsString()
  sessionId?: string;
}

class AnswerDto {
  @IsString()
  questionId!: string;

  @IsString()
  selectedOption!: string;

  /** Se guarda en silencio: sin cronómetro visible, genera ansiedad. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  responseMs?: number;
}

class SkipDto {
  @IsString()
  sessionId!: string;
}

@Controller('placement')
export class PlacementController {
  constructor(private readonly placement: PlacementService) {}

  @Post('start')
  start(@Body() dto: StartPlacementDto) {
    return this.placement.start(dto.sessionId);
  }

  /** Paso [4], rama "soy principiante". */
  @Post('skip')
  skip(@Body() dto: SkipDto) {
    return this.placement.skipAsBeginner(dto.sessionId);
  }

  @Post(':testId/answer')
  answer(@Param('testId') testId: string, @Body() dto: AnswerDto) {
    return this.placement.answer(testId, dto.questionId, dto.selectedOption, dto.responseMs);
  }

  @Get(':testId/result')
  result(@Param('testId') testId: string) {
    return this.placement.result(testId);
  }
}
