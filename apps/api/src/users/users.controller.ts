import { Body, Controller, Get, Patch, Put, UseGuards } from '@nestjs/common';
import type { User } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { LearningPathService } from '../learning-path/learning-path.service';
import { TutorsService } from '../tutors/tutors.service';
import { SelectTutorDto, UpdateNotificationsDto } from './dto/users.dto';
import { UsersService } from './users.service';

@Controller('users/me')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly tutors: TutorsService,
    private readonly learningPath: LearningPathService,
  ) {}

  @Get()
  me(@CurrentUser() user: User) {
    return this.users.getMe(user.id);
  }

  /** Paso [8]. */
  @Patch('tutor')
  selectTutor(@CurrentUser() user: User, @Body() dto: SelectTutorDto) {
    return this.tutors.select(user, dto.tutorId);
  }

  /** Paso [9]. */
  @Put('notifications')
  updateNotifications(@CurrentUser() user: User, @Body() dto: UpdateNotificationsDto) {
    return this.users.updateNotifications(user, dto);
  }

  @Get('notifications')
  getNotifications(@CurrentUser() user: User) {
    return this.users.getNotifications(user.id);
  }

  /** La ruta de aprendizaje generada al terminar el onboarding. */
  @Get('path')
  path(@CurrentUser() user: User) {
    return this.learningPath.getPath(user.id);
  }

  @Get('tasks')
  tasks(@CurrentUser() user: User) {
    return this.users.getDailyTasks(user.id);
  }
}
