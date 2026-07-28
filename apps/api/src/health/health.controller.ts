import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Comprueba que la API responde y que la base de datos está viva.
   * Reporta el contenido sembrado: si sale 0 en todo, falta correr el seed.
   */
  @Get()
  async check() {
    const [interests, tutors, questions] = await Promise.all([
      this.prisma.interest.count(),
      this.prisma.tutor.count(),
      this.prisma.placementQuestion.count(),
    ]);

    return {
      status: 'ok',
      database: 'connected',
      seed: { interests, tutors, placementQuestions: questions },
    };
  }
}
