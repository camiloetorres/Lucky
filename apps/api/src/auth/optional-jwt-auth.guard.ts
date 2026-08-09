import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Deja pasar con o sin token. Si viene un JWT válido, adjunta el usuario; si
 * no, la request sigue anónima. Lo usan los endpoints que se ven durante el
 * onboarding, cuando la cuenta todavía no existe.
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  override handleRequest<TUser>(_err: unknown, user: TUser): TUser {
    return (user || undefined) as TUser;
  }
}
