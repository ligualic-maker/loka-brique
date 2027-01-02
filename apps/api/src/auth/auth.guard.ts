import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, createParamDecorator } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
export type Claims={sub:string;role:'individual'|'agent'|'agency'|'developer'|'admin'};
@Injectable() export class AuthGuard implements CanActivate {
 constructor(private jwt:JwtService){}
 async canActivate(ctx:ExecutionContext){const req=ctx.switchToHttp().getRequest();const token=req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];if(!token)throw new UnauthorizedException();try{req.user=await this.jwt.verifyAsync(token,{secret:process.env.JWT_SECRET});return true;}catch{throw new UnauthorizedException();}}
}
export const CurrentUser=createParamDecorator((_data:unknown,ctx:ExecutionContext)=>ctx.switchToHttp().getRequest().user as Claims);
@Injectable() export class OptionalAuthGuard extends AuthGuard {
  async canActivate(ctx: ExecutionContext) {
    try { return await super.canActivate(ctx); } catch { return true; }
  }
}
