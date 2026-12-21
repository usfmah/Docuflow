import {
  Body,
  Controller,
  Delete,
  ExecutionContext,
  Headers,
  HttpCode,
  HttpException,
  Injectable,
  Post,
  UnauthorizedException,
  Header,
} from '@nestjs/common';
import { randomBytes, scrypt, createHash, timingSafeEqual } from 'node:crypto';
import { db } from './db.js';
const secret = () => randomBytes(32).toString('hex');
const digest = (value: string) =>
  createHash('sha256').update(value).digest('hex');
function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 ** 2 },
      (e, key) => (e ? reject(e) : resolve(key)),
    ),
  );
}
export async function provision(
  login: string,
  password: string,
  workspace: string,
  role: string,
) {
  if (
    !login ||
    password.length < 15 ||
    password.length > 256 ||
    !/^[a-z0-9-]{1,64}$/.test(workspace)
  )
    throw Error('Check login, password (15–256 characters) and workspace');
  const salt = secret();
  await db.query(
    'WITH u AS (INSERT INTO users VALUES($1,$2,$3) RETURNING login) INSERT INTO members SELECT login,$4,$5 FROM u',
    [login, salt, await derive(password, salt), workspace, role],
  );
}
@Controller('sessions')
export class Sessions {
  private count = 0;
  private until = 0;
  private active = 0;
  @Post()
  @Header('Cache-Control', 'no-store')
  async login(@Body() body: { login: string; password: string }) {
    if (Date.now() > this.until) {
      this.until = Date.now() + 60000;
      this.count = 0;
    }
    if (++this.count > 30 || this.active >= 2)
      throw new HttpException('Try later', 429);
    if (
      typeof body?.login !== 'string' ||
      typeof body.password !== 'string' ||
      body.password.length > 256
    )
      throw new UnauthorizedException();
    this.active++;
    try {
      const user = (
        await db.query('SELECT * FROM users WHERE login=$1', [body.login])
      ).rows[0];
      const key = await derive(body.password, user?.salt ?? secret());
      if (!user || !timingSafeEqual(user.verifier, key))
        throw new UnauthorizedException();
      const token = secret();
      await db.query(
        "INSERT INTO sessions VALUES($1,$2,now()+interval '1 hour')",
        [digest(token), body.login],
      );
      return { token };
    } finally {
      this.active--;
    }
  }
  @Delete()
  @HttpCode(204)
  async logout(@Headers('authorization') value = '') {
    await db.query('DELETE FROM sessions WHERE digest=$1', [
      digest(value.slice(7)),
    ]);
  }
}
@Injectable()
export class Access {
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const token = /^Bearer ([a-f0-9]{64})$/.exec(
      req.headers.authorization ?? '',
    )?.[1];
    if (!token) throw new UnauthorizedException();
    const member = (
      await db.query(
        'SELECT role FROM members JOIN sessions USING(login) WHERE digest=$1 AND expires>now() AND workspace=$2',
        [digest(token), req.params.workspaceId],
      )
    ).rows[0];
    return (
      !!member &&
      (member.role === 'writer' || ['GET', 'HEAD'].includes(req.method))
    );
  }
}
