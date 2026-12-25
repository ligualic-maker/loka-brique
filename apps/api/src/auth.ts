import { BadRequestException, Body, CanActivate, ConflictException, Controller, createParamDecorator, ExecutionContext, Get, Injectable, Module, OnModuleDestroy, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Pool } from 'pg';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'crypto';
import type { Request, Response } from 'express';

type Role='individual'|'agent'|'agency'|'developer'|'admin';
type Claims={sub:string;role:Role};
const digest=(v:string)=>createHash('sha256').update(v).digest('hex');
class RegisterDto {
 @IsString() @MinLength(2) @MaxLength(120) fullName!:string;
 @IsEmail() @MaxLength(254) email!:string;
 @IsString() @MinLength(12) @MaxLength(72) password!:string;
 @IsOptional() @IsIn(['individual','agent','agency','developer']) role?:Role;
}
class LoginDto { @IsEmail() @MaxLength(254) email!:string; @IsString() @MinLength(1) @MaxLength(72) password!:string; }
@Injectable() class Db extends Pool implements OnModuleDestroy { constructor(){super({connectionString:process.env.DATABASE_URL});} async onModuleDestroy(){await this.end();} }
@Injectable() class AuthGuard implements CanActivate {
 constructor(private jwt:JwtService){}
 async canActivate(ctx:ExecutionContext){const req=ctx.switchToHttp().getRequest(); const token=req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]; if(!token) throw new UnauthorizedException(); try{req.user=await this.jwt.verifyAsync(token,{secret:process.env.JWT_SECRET}); return true;}catch{throw new UnauthorizedException();}}
}
const CurrentUser=createParamDecorator((_data:unknown,ctx:ExecutionContext)=>ctx.switchToHttp().getRequest().user as Claims);
@Injectable() class AuthService {
 constructor(private db:Db,private jwt:JwtService){}
 async issue(user:{id:string;role:Role}){
  const id=randomUUID(), secret=randomBytes(32).toString('base64url');
  await this.db.query('INSERT INTO auth_sessions(id,user_id,token_hash,expires_at) VALUES($1,$2,$3,now()+interval \'7 days\')',[id,user.id,digest(secret)]);
  return {accessToken:await this.jwt.signAsync({sub:user.id,role:user.role},{secret:process.env.JWT_SECRET,expiresIn:'15m'}),refresh:`${id}.${secret}`};
 }
 async register(dto:RegisterDto){
  if(Buffer.byteLength(dto.password)>72) throw new BadRequestException('Mot de passe trop long');
  if(!dto.fullName.trim()) throw new BadRequestException('Nom requis');
  const hash=await bcrypt.hash(dto.password,12);
  try{const r=await this.db.query('INSERT INTO users(full_name,email,password_hash,role) VALUES($1,$2,$3,$4) RETURNING id,role',[dto.fullName.trim(),dto.email.trim().toLowerCase(),hash,dto.role||'individual']); return this.issue(r.rows[0]);}
  catch(e:any){if(e.code==='23505') throw new ConflictException('Compte déjà existant'); throw e;}
 }
 async login(dto:LoginDto){
  const r=await this.db.query('SELECT id,role,password_hash FROM users WHERE lower(email)=$1',[dto.email.trim().toLowerCase()]);
  const hash=r.rows[0]?.password_hash || '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6Ttxg3KpXvFq7G1qVQpZ1Q2GZKJ0e';
  const ok=await bcrypt.compare(dto.password,hash);
  if(!ok || !r.rows[0] || Buffer.byteLength(dto.password)>72) throw new UnauthorizedException('Identifiants incorrects');
  return this.issue(r.rows[0]);
 }
 async refresh(raw:string){
  const [id,secret,...extra]=(raw||'').split('.');
  if(!/^[0-9a-f-]{36}$/.test(id||'') || !secret || extra.length) throw new UnauthorizedException();
  const client=await this.db.connect();
  try{
   await client.query('BEGIN');
   const r=await client.query('UPDATE auth_sessions SET revoked_at=now() WHERE id=$1 AND token_hash=$2 AND revoked_at IS NULL AND expires_at>now() RETURNING user_id',[id,digest(secret)]);
   if(!r.rowCount){await client.query('ROLLBACK'); throw new UnauthorizedException();}
   const u=await client.query('SELECT id,role FROM users WHERE id=$1',[r.rows[0].user_id]);
   const nextId=randomUUID(), nextSecret=randomBytes(32).toString('base64url');
   await client.query('INSERT INTO auth_sessions(id,user_id,token_hash,expires_at) VALUES($1,$2,$3,now()+interval \'7 days\')',[nextId,u.rows[0].id,digest(nextSecret)]);
   const accessToken=await this.jwt.signAsync({sub:u.rows[0].id,role:u.rows[0].role},{secret:process.env.JWT_SECRET,expiresIn:'15m'});
   await client.query('COMMIT'); return {accessToken,refresh:`${nextId}.${nextSecret}`};
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
 }
 async logout(raw:string){const [id,secret]=(raw||'').split('.'); if(/^[0-9a-f-]{36}$/.test(id||'') && secret) await this.db.query('UPDATE auth_sessions SET revoked_at=now() WHERE id=$1 AND token_hash=$2',[id,digest(secret)]);}
 async me(id:string){const r=await this.db.query('SELECT id,full_name AS "fullName",email,phone,role,created_at AS "createdAt" FROM users WHERE id=$1',[id]); if(!r.rows[0]) throw new UnauthorizedException(); return r.rows[0];}
}
function cookie(req:Request){return (req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('loka_refresh='))?.slice('loka_refresh='.length)||'';}
function setCookie(res:Response,value:string){res.cookie('loka_refresh',value,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/api/v1/auth',maxAge:7*86400000});}
@Controller('auth') class AuthController {
 constructor(private auth:AuthService){}
 @Post('register') @Throttle({default:{limit:5,ttl:60000}}) async register(@Body() dto:RegisterDto,@Res({passthrough:true}) res:Response){const s=await this.auth.register(dto);setCookie(res,s.refresh);return {accessToken:s.accessToken};}
 @Post('login') @Throttle({default:{limit:5,ttl:60000}}) async login(@Body() dto:LoginDto,@Res({passthrough:true}) res:Response){const s=await this.auth.login(dto);setCookie(res,s.refresh);return {accessToken:s.accessToken};}
 @Post('refresh') @Throttle({default:{limit:20,ttl:60000}}) async refresh(@Req() req:Request,@Res({passthrough:true}) res:Response){const s=await this.auth.refresh(cookie(req));setCookie(res,s.refresh);return {accessToken:s.accessToken};}
 @Post('logout') async logout(@Req() req:Request,@Res({passthrough:true}) res:Response){await this.auth.logout(cookie(req));res.clearCookie('loka_refresh',{path:'/api/v1/auth',sameSite:'strict',secure:process.env.NODE_ENV==='production'});return {ok:true};}
 @Get('me') @UseGuards(AuthGuard) me(@CurrentUser() user:Claims){return this.auth.me(user.sub);}
}
@Module({imports:[JwtModule.register({})],providers:[Db,AuthService,AuthGuard],controllers:[AuthController]}) export class AuthModule {}
