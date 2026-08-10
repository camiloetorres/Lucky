import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { StudyItemStatus, type User } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { LessonSessionService } from './lesson-session.service';
import { StudyPlanService } from './study-plan.service';

class UpdateItemDto {
  @IsEnum(StudyItemStatus)
  status!: StudyItemStatus;
}

class PreviewPlanDto {
  @IsString()
  sessionId!: string;
}

class AdoptPlanDto {
  @IsString()
  sessionId!: string;
}

class LessonMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  content!: string;

  @IsOptional()
  @IsString()
  audioUrl?: string;
}

class FinishLessonDto {
  /** false cuando el usuario se sale a medias: la clase queda para retomar. */
  @IsOptional()
  @IsBoolean()
  markDone?: boolean;
}

/** El programa que el tutor diseña. */
@Controller('study-plan')
export class StudyPlanController {
  constructor(
    private readonly studyPlan: StudyPlanService,
    private readonly lessons: LessonSessionService,
  ) {}

  /**
   * Vista previa desde la sesión anónima, antes del registro. No se guarda:
   * es el gancho para pedir la cuenta ("guarda tu plan").
   */
  @Post('preview')
  preview(@Body() dto: PreviewPlanDto) {
    return this.studyPlan.preview(dto.sessionId);
  }

  /** Genera (o regenera) el plan y lo guarda. El anterior queda archivado. */
  @Post('generate')
  @UseGuards(JwtAuthGuard)
  generate(@CurrentUser() user: User) {
    return this.studyPlan.generate(user.id);
  }

  /**
   * Para quien creó la cuenta ya y hace el test de nivel más tarde: adopta
   * el plan de esa sesión anónima (ya vista con `/study-plan/preview`) en
   * la cuenta que ya tiene, sin volver a registrarse.
   */
  @Post('adopt')
  @UseGuards(JwtAuthGuard)
  adopt(@CurrentUser() user: User, @Body() dto: AdoptPlanDto) {
    return this.studyPlan.adoptSessionForUser(user.id, dto.sessionId);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  getActive(@CurrentUser() user: User) {
    return this.studyPlan.getActive(user.id);
  }

  @Patch('items/:itemId')
  @UseGuards(JwtAuthGuard)
  updateItem(
    @CurrentUser() user: User,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateItemDto,
  ) {
    return this.studyPlan.setItemStatus(user.id, itemId, dto.status);
  }

  // --- La clase, dada por el tutor -------------------------------------------

  /** Abre la clase (o la retoma si quedó a medias). */
  @Post('items/:itemId/start')
  @UseGuards(JwtAuthGuard)
  startLesson(@CurrentUser() user: User, @Param('itemId') itemId: string) {
    return this.lessons.start(user, itemId);
  }

  @Post('lessons/:conversationId/message')
  @UseGuards(JwtAuthGuard)
  lessonMessage(
    @CurrentUser() user: User,
    @Param('conversationId') conversationId: string,
    @Body() dto: LessonMessageDto,
  ) {
    return this.lessons.sendMessage(user, conversationId, dto.content, dto.audioUrl);
  }

  @Post('lessons/:conversationId/finish')
  @UseGuards(JwtAuthGuard)
  finishLesson(
    @CurrentUser() user: User,
    @Param('conversationId') conversationId: string,
    @Body() dto: FinishLessonDto,
  ) {
    return this.lessons.finish(user, conversationId, dto.markDone ?? true);
  }
}
