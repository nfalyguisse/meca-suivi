import { CurrentUser, Public } from '@nestjs/authentication';
import type { TokenPair } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  loginSchema,
  signupSchema,
  type Login,
  type Signup,
} from './auth.schemas.js';
import { AuthService, type OpenedSession } from './auth.service.js';
import type { AuthenticatedUser } from './authenticated-user.js';
import {
  clearRefreshCookie,
  readRefreshCookie,
  setRefreshCookie,
} from './refresh-cookie.js';

/** Le refresh token n'y figure jamais : il part seulement dans le cookie. */
interface AccessToken {
  accessToken: string;
  /** Durée de validité, en secondes. */
  expiresIn: number;
}

type SessionResponse = AccessToken & { user: AuthenticatedUser };

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('signup')
  @Public()
  @UseGuards(ThrottlerGuard)
  async signup(
    @Body({ schema: signupSchema }) body: Signup,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SessionResponse> {
    return toSessionResponse(await this.auth.signup(body), response);
  }

  @Post('login')
  @HttpCode(200)
  @Public()
  @UseGuards(ThrottlerGuard)
  async login(
    @Body({ schema: loginSchema }) body: Login,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SessionResponse> {
    return toSessionResponse(await this.auth.login(body), response);
  }

  @Post('refresh')
  @HttpCode(200)
  @Public()
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AccessToken> {
    const tokens = await this.auth.refresh(readRefreshCookie(request));
    return toAccessToken(tokens, response);
  }

  // Publique : on doit pouvoir se déconnecter avec un access token expiré
  @Post('logout')
  @HttpCode(204)
  @Public()
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.logout(readRefreshCookie(request));
    clearRefreshCookie(response);
  }

  @Get('me')
  @Can.Anyone()
  me(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }
}

function toSessionResponse(
  { tokens, user }: OpenedSession,
  response: Response,
): SessionResponse {
  return { ...toAccessToken(tokens, response), user };
}

function toAccessToken(
  { accessToken, expiresIn, refreshToken }: TokenPair,
  response: Response,
): AccessToken {
  setRefreshCookie(response, refreshToken);
  return { accessToken, expiresIn };
}
