import {DocumentsModule} from './documents';
import {ModerationModule} from './moderation';
import {SearchModule} from './search';
import { PhotosModule } from './photos';
import { PropertiesModule } from './properties/properties';
import 'reflect-metadata';
import { config } from 'dotenv';
import { resolve } from 'path';
config({path:resolve(process.cwd(),'../../.env')});
import { Controller, Get, Module, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { AuthModule } from './auth/auth';
@Controller() class AppController { @Get('health') health() { return {status:'ok',service:'loka-api'}; } }
@Module({imports:[AuthModule,PropertiesModule,PhotosModule,SearchModule,ModerationModule,DocumentsModule,ThrottlerModule.forRoot([{ttl:60000,limit:30}])],controllers:[AppController],providers:[{provide:APP_GUARD,useClass:ThrottlerGuard}]}) class AppModule {}
async function bootstrap(){
 if(!process.env.DATABASE_URL || !process.env.JWT_SECRET || process.env.JWT_SECRET.length<32) throw new Error('DATABASE_URL et JWT_SECRET (32 caractères minimum) requis');
 const app=await NestFactory.create(AppModule);
 app.setGlobalPrefix('api/v1');
 app.enableCors({origin:process.env.WEB_ORIGIN || 'http://localhost:3000',credentials:true});
 app.useGlobalPipes(new ValidationPipe({whitelist:true,forbidNonWhitelisted:true,transform:true}));
 await app.listen(3001);
}
bootstrap();
