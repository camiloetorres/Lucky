import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { StudyItemStatus, type User } from '@prisma/client';
import { IsEnum, IsString } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { StudyPlanService } from './study-plan.service';

class UpdateItemDto {
  @IsEnum(StudyItemStatus)
  status!: StudyItemStatus;
}

class PreviewPlanDto {
  @IsString()
  sessionId!: string;
}

/** El programa que el tutor diseña. */
@Controller('study-plan')
export class StudyPlanController {
  constructor(private readonly studyPlan: StudyPlanService) {}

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
}
