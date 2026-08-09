import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @IsEmail({}, { message: 'Escribe un correo válido' })
  email!: string;

  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  @MaxLength(72, { message: 'La contraseña es demasiado larga' })
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;

  /** Sesión anónima del onboarding, para hacer el merge. */
  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;

  /**
   * Número de WhatsApp en formato internacional (+57...).
   *
   * Opcional a propósito: obligarlo hundiría el registro y Meta exige que el
   * opt-in sea inequívoco. Sin `whatsappOptIn` no se sella nada.
   */
  @IsOptional()
  @IsString()
  @Matches(/^\+[1-9]\d{7,14}$/, {
    message: 'Escribe el número con el indicativo del país, por ejemplo +573001234567',
  })
  whatsappPhone?: string;

  /** La casilla que el usuario marcó. Es lo que sella el opt-in. */
  @IsOptional()
  @IsBoolean()
  whatsappOptIn?: boolean;
}

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  password!: string;
}

export class RefreshDto {
  @IsString()
  refreshToken!: string;
}
