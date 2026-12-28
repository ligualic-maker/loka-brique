import {BadRequestException, Controller, Get, Header, Injectable, Module, NotFoundException, OnModuleDestroy, Param, ParseUUIDPipe, Post, Res, UploadedFiles, UseGuards, UseInterceptors} from '@nestjs/common';
import {FilesInterceptor} from '@nestjs/platform-express';
import {AuthGuard, Claims, CurrentUser} from './auth/auth.guard';
import {AuthModule} from './auth/auth';
import {memoryStorage} from 'multer';
import {Pool} from 'pg';
import {randomUUID} from 'crypto';
import {mkdir,writeFile,readFile,rm} from 'fs/promises';
import {resolve} from 'path';
import sharp from 'sharp';
import type {Response} from 'express';
const root=resolve(process.env.MEDIA_DIR||'media');
@Injectable() class Photos extends Pool implements OnModuleDestroy {
 constructor(){super({connectionString:process.env.DATABASE_URL});this.query('ALTER TABLE property_photos DROP COLUMN IF EXISTS image_data').catch(()=>{});}
 async onModuleDestroy(){await this.end();}
 async list(property:string,user?:string){return (await this.query(`SELECT ph.id,ph.position,ph.width,ph.height FROM property_photos ph JOIN properties p ON p.id=ph.property_id WHERE p.id=$1 AND (p.status='published' OR p.owner_id=$2) ORDER BY ph.position`,[property,user||null])).rows;}
 async upload(property:string,user:string,files:Express.Multer.File[]){
 if(!files?.length||files.length>8)throw new BadRequestException('Choisissez entre 1 et 8 photos.');
 // Fast ownership check before processing, repeated inside the transaction.
 if(!(await this.query("SELECT 1 FROM properties WHERE id=$1 AND owner_id=$2 AND status IN ('draft','pending_review')",[property,user])).rowCount)throw new NotFoundException();
 const prepared=[] as {id:string;data:Buffer;width:number;height:number}[];
 for(const f of files){try{
 const image=sharp(f.buffer,{limitInputPixels:40000000}).rotate();
 const m=await image.metadata(); if(!m.format||!['jpeg','png','webp'].includes(m.format)|| (m.pages||1)>1)throw new Error();
 const {data,info}=await image.resize({width:1600,height:1200,fit:'inside',withoutEnlargement:true}).webp({quality:80}).toBuffer({resolveWithObject:true});
 prepared.push({id:randomUUID(),data,width:info.width,height:info.height});
 }catch{throw new BadRequestException('Image invalide : JPEG, PNG ou WebP non animé requis.');}}
 await mkdir(root,{recursive:true});const client=await this.connect();const written:string[]=[];
 try{await client.query('BEGIN');const own=await client.query("SELECT 1 FROM properties WHERE id=$1 AND owner_id=$2 AND status IN ('draft','pending_review') FOR UPDATE",[property,user]);if(!own.rowCount)throw new NotFoundException();
 const used=await client.query('SELECT position FROM property_photos WHERE property_id=$1',[property]);const taken=new Set(used.rows.map(r=>r.position));const free=Array.from({length:8},(_,i)=>i).filter(i=>!taken.has(i));if(prepared.length>free.length)throw new BadRequestException('Maximum 8 photos par bien.');
 const rows=[];for(let i=0;i<prepared.length;i++){const a=prepared[i];const key=a.id+'.webp';await writeFile(resolve(root,key),a.data,{flag:'wx'});written.push(key);await client.query('INSERT INTO property_photos(id,property_id,position,storage_key,width,height) VALUES($1,$2,$3,$4,$5,$6)',[a.id,property,free[i],key,a.width,a.height]);rows.push({id:a.id,position:free[i],width:a.width,height:a.height});}
 await client.query('COMMIT');return rows;
 }catch(e){await client.query('ROLLBACK');await Promise.all(written.map(k=>rm(resolve(root,k),{force:true})));throw e;}finally{client.release();}
 }
 async image(id:string){const r=await this.query("SELECT ph.storage_key FROM property_photos ph JOIN properties p ON p.id=ph.property_id WHERE ph.id=$1 AND p.status IN ('published','pending_review')",[id]);if(!r.rowCount)throw new NotFoundException();try{return await readFile(resolve(root,r.rows[0].storage_key));}catch{throw new NotFoundException();}}
}
@Controller() class PhotoController{
 constructor(private photos:Photos){}
 @Get('properties/:id/photos') list(@Param('id',ParseUUIDPipe) id:string){return this.photos.list(id);}
 @Get('properties/:id/photos/mine') @UseGuards(AuthGuard) mine(@Param('id',ParseUUIDPipe) id:string,@CurrentUser() u:Claims){return this.photos.list(id,u.sub);}
 @Post('properties/:id/photos') @UseGuards(AuthGuard) @UseInterceptors(FilesInterceptor('photos',8,{storage:memoryStorage(),limits:{fileSize:8*1024*1024,files:8}})) upload(@Param('id',ParseUUIDPipe) id:string,@CurrentUser() u:Claims,@UploadedFiles() files:Express.Multer.File[]){return this.photos.upload(id,u.sub,files);}
 @Get('photos/:id') @Header('Content-Type','image/webp') @Header('Cache-Control','public, max-age=300') async image(@Param('id',ParseUUIDPipe) id:string,@Res() res:Response){res.send(await this.photos.image(id));}
}
@Module({imports:[AuthModule],providers:[Photos],controllers:[PhotoController]}) export class PhotosModule{}
