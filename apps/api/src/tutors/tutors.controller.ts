import { Controller, Get, UseGuards } from '@nestjs/common';
import type { User } from '@prisma/client';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { TutorsService } from './tutors.service';

@Controller('tutors')
export class TutorsController {
  constructor(private readonly tutors: TutorsService) {}

  /**
   * Público a propósito: la pantalla [8] se ve justo después del registro,
   * pero también queremos poder mostrar los tutores en la landing.
   * Guard opcional — si viene token, filtra según plan y nivel.
   */
  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  list(@CurrentUser() user?: User) {
    return this.tutors.list(user);
  }
}
