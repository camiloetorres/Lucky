import { Module } from '@nestjs/common';
import { ProgressModule } from '../progress/progress.module';
import { GameController } from './game.controller';
import { GameService } from './game.service';

@Module({
  imports: [ProgressModule],
  controllers: [GameController],
  providers: [GameService],
  // AuthService lo usa para aterrizar al usuario tras el test de nivelación.
  exports: [GameService],
})
export class GameModule {}
