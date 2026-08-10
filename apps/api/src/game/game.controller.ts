import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { IsNumber, Max, Min } from 'class-validator';
import type { User } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { GameService } from './game.service';

class CompleteSublevelDto {
  /** Precisión de la pasada, 0..1. El servidor decide las estrellas. */
  @IsNumber()
  @Min(0)
  @Max(1)
  score!: number;
}

@Controller('game')
@UseGuards(JwtAuthGuard)
export class GameController {
  constructor(private readonly game: GameService) {}

  @Get('map')
  map(@CurrentUser() user: User) {
    return this.game.getMap(user.id);
  }

  @Get('sublevel/:id')
  open(@CurrentUser() user: User, @Param('id') id: string) {
    return this.game.openSublevel(user.id, id);
  }

  @Post('sublevel/:id/complete')
  complete(@CurrentUser() user: User, @Param('id') id: string, @Body() dto: CompleteSublevelDto) {
    return this.game.completeSublevel(user, id, dto.score);
  }
}
