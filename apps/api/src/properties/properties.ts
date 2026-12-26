import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Injectable, Module, NotFoundException, OnModuleDestroy, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayUnique, IsArray, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { Pool } from 'pg';
import { AuthGuard, Claims, CurrentUser } from '../auth/auth.guard';
import { AuthModule } from '../auth/auth';
const types=['studio','apartment','house','duplex','land','commercial'];
const amenities=['parking','forage','security','air_conditioning','fiber','generator'];
class CreateDto {
 @IsString() @MinLength(5) @MaxLength(150) title!:string;
 @IsOptional() @IsString() @MaxLength(5000) description?:string;
 @IsIn(['sale','rent']) transactionType!:string;
 @IsIn(types) propertyType!:string;
 @IsInt() @Min(0) @Max(1000000000000) priceXof!:number;
 @IsOptional() @IsInt() @Min(0) @Max(100) bedrooms?:number;
 @IsOptional() @IsInt() @Min(0) @Max(100) bathrooms?:number;
 @IsOptional() @IsNumber({maxDecimalPlaces:2}) @Min(.01) @Max(100000000) areaM2?:number;
 @IsString() @MinLength(2) @MaxLength(100) commune!:string;
 @IsOptional() @IsString() @MaxLength(100) neighborhood?:string;
 @IsOptional() @IsString() @MaxLength(200) landmark?:string;
 @IsOptional() @IsNumber() @Min(-90) @Max(90) latitude?:number;
 @IsOptional() @IsNumber() @Min(-180) @Max(180) longitude?:number;
 @IsOptional() @IsArray() @ArrayMaxSize(6) @ArrayUnique() @IsIn(amenities,{each:true}) amenities?:string[];
}
class UpdateDto {
 @IsOptional() @IsString() @MinLength(5) @MaxLength(150) title?:string;
 @IsOptional() @IsString() @MaxLength(5000) description?:string;
 @IsOptional() @IsIn(['sale','rent']) transactionType?:string;
 @IsOptional() @IsIn(types) propertyType?:string;
 @IsOptional() @IsInt() @Min(0) @Max(1000000000000) priceXof?:number;
 @IsOptional() @IsInt() @Min(0) @Max(100) bedrooms?:number;
 @IsOptional() @IsInt() @Min(0) @Max(100) bathrooms?:number;
 @IsOptional() @IsNumber({maxDecimalPlaces:2}) @Min(.01) @Max(100000000) areaM2?:number;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) commune?:string;
 @IsOptional() @IsString() @MaxLength(100) neighborhood?:string;
 @IsOptional() @IsString() @MaxLength(200) landmark?:string;
 @IsOptional() @IsNumber() @Min(-90) @Max(90) latitude?:number;
 @IsOptional() @IsNumber() @Min(-180) @Max(180) longitude?:number;
 @IsOptional() @IsArray() @ArrayMaxSize(6) @ArrayUnique() @IsIn(amenities,{each:true}) amenities?:string[];
}
class ListDto { @IsOptional() @IsString() @MaxLength(100) commune?:string; @IsOptional() @IsIn(['sale','rent']) transactionType?:string; @IsOptional() @IsIn(types) propertyType?:string; @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(1000000000000) minPrice?:number; @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(1000000000000) maxPrice?:number; @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(10000) page=1; }
const columns={title:'title',description:'description',transactionType:'transaction_type',propertyType:'property_type',priceXof:'price_xof',bedrooms:'bedrooms',bathrooms:'bathrooms',areaM2:'area_m2',commune:'commune',neighborhood:'neighborhood',landmark:'landmark',amenities:'amenities'} as const;
const projection=`id,owner_id AS "ownerId",title,description,transaction_type AS "transactionType",property_type AS "propertyType",price_xof AS "priceXof",bedrooms,bathrooms,area_m2 AS "areaM2",commune,neighborhood,landmark,amenities, status, created_at AS "createdAt",updated_at AS "updatedAt"`;
function fields(dto:UpdateDto){const out:{col:string;val:unknown;expr?:string}[]=[];for(const [k,c] of Object.entries(columns)){const v=(dto as any)[k];if(v!==undefined){if(typeof v==='string'&&!v.trim()&&['title','commune'].includes(k))throw new BadRequestException('Champ obligatoire vide');out.push({col:c,val:typeof v==='string'?v.trim():v});}}if((dto.latitude===undefined)!==(dto.longitude===undefined))throw new BadRequestException('Latitude et longitude doivent être fournies ensemble');if(dto.latitude!==undefined)out.push({col:'location',val:null,expr:'geo'});return out;}
@Injectable() class PropertiesService extends Pool implements OnModuleDestroy {
 constructor(){super({connectionString:process.env.DATABASE_URL});} async onModuleDestroy(){await this.end();}
 async create(u:Claims,d:CreateDto){const f=fields(d);const vals:unknown[]=[u.sub];const expr=f.map(x=>{if(x.expr){vals.push(d.longitude,d.latitude);return `ST_SetSRID(ST_MakePoint($${vals.length-1},$${vals.length}),4326)::geography`;}vals.push(x.val);return `$${vals.length}`;});const r=await this.query(`INSERT INTO properties(owner_id,${f.map(x=>x.col).join(',')}) VALUES($1,${expr.join(',')}) RETURNING ${projection}`,vals);return r.rows[0];}
 async mine(u:Claims){return (await this.query(`SELECT ${projection} FROM properties WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 100`,[u.sub])).rows;}
 async get(id:string,u?:Claims){const r=await this.query(`SELECT ${projection} FROM properties WHERE id=$1 AND (status='published' OR owner_id=$2)`,[id,u?.sub||null]);if(!r.rowCount)throw new NotFoundException();return r.rows[0];}
 async update(id:string,u:Claims,d:UpdateDto){const f=fields(d);if(!f.length)return this.getOwned(id,u);const vals:unknown[]=[id,u.sub];const set=f.map(x=>{if(x.expr){vals.push(d.longitude,d.latitude);return `location=ST_SetSRID(ST_MakePoint($${vals.length-1},$${vals.length}),4326)::geography`;}vals.push(x.val);return `${x.col}=$${vals.length}`;});const r=await this.query(`UPDATE properties SET ${set.join(',')},updated_at=now() WHERE id=$1 AND owner_id=$2 AND status IN ('draft','pending_review') RETURNING ${projection}`,vals);if(!r.rowCount)throw new NotFoundException('Bien modifiable introuvable');return r.rows[0];}
 async getOwned(id:string,u:Claims){const r=await this.query(`SELECT ${projection} FROM properties WHERE id=$1 AND owner_id=$2`,[id,u.sub]);if(!r.rowCount)throw new NotFoundException();return r.rows[0];}
 async submit(id:string,u:Claims){const r=await this.query(`UPDATE properties SET status='pending_review',submitted_at=now(),updated_at=now() WHERE id=$1 AND owner_id=$2 AND status='draft' RETURNING ${projection}`,[id,u.sub]);if(!r.rowCount)throw new NotFoundException('Brouillon introuvable');return r.rows[0];}
 async archive(id:string,u:Claims){const r=await this.query(`UPDATE properties SET status='archived',updated_at=now() WHERE id=$1 AND owner_id=$2 AND status IN ('draft','pending_review','published','rented','sold') RETURNING id`,[id,u.sub]);if(!r.rowCount)throw new NotFoundException();return {ok:true};}
 async pending(u:Claims){if(u.role!=='admin')throw new ForbiddenException('Admin uniquement');return (await this.query(`SELECT ${projection} FROM properties WHERE status='pending_review' ORDER BY submitted_at ASC LIMIT 100`)).rows;}
async approve(id:string,u:Claims){if(u.role!=='admin')throw new ForbiddenException('Admin uniquement');const r=await this.query(`UPDATE properties SET status='published',published_at=now(),updated_at=now() WHERE id=$1 AND status='pending_review' RETURNING ${projection}`,[id]);if(!r.rowCount)throw new NotFoundException('Annonce introuvable ou déjà traitée');return r.rows[0];}
 async list(q:ListDto){if(q.minPrice!==undefined&&q.maxPrice!==undefined&&q.minPrice>q.maxPrice)throw new BadRequestException('Budget invalide');const v:unknown[]=[];const where=["status='published'"];for(const [value,clause] of [[q.commune,'lower(commune)=lower(?)'],[q.transactionType,'transaction_type=?'],[q.propertyType,'property_type=?'],[q.minPrice,'price_xof>=?'],[q.maxPrice,'price_xof<=?']] as const){if(value!==undefined){v.push(value);where.push(clause.replace('?',`$${v.length}`));}}v.push((q.page-1)*20);const r=await this.query(`SELECT ${projection} FROM properties WHERE ${where.join(' AND ')} ORDER BY created_at DESC,id DESC LIMIT 20 OFFSET $${v.length}`,v);return {items:r.rows,page:q.page};}
}
@Controller('properties') class PropertiesController {
 constructor(private s:PropertiesService){}
 @Get() list(@Query() q:ListDto){return this.s.list(q);}
 @Get('mine') @UseGuards(AuthGuard) mine(@CurrentUser() u:Claims){return this.s.mine(u);}
 @Get(':id') get(@Param('id',ParseUUIDPipe) id:string){return this.s.get(id);}
 @Post() @UseGuards(AuthGuard) create(@CurrentUser() u:Claims,@Body() d:CreateDto){return this.s.create(u,d);}
 @Patch(':id') @UseGuards(AuthGuard) update(@Param('id',ParseUUIDPipe) id:string,@CurrentUser() u:Claims,@Body() d:UpdateDto){return this.s.update(id,u,d);}
 @Post(':id/submit') @UseGuards(AuthGuard) submit(@Param('id',ParseUUIDPipe) id:string,@CurrentUser() u:Claims){return this.s.submit(id,u);}
 @Delete(':id') @UseGuards(AuthGuard) archive(@Param('id',ParseUUIDPipe) id:string,@CurrentUser() u:Claims){return this.s.archive(id,u);}
 @Get('admin/pending') @UseGuards(AuthGuard) pending(@CurrentUser() u:Claims){return this.s.pending(u);}
@Post(':id/approve') @UseGuards(AuthGuard) approve(@Param('id',ParseUUIDPipe) id:string,@CurrentUser() u:Claims){return this.s.approve(id,u);}
}
@Module({imports:[AuthModule],controllers:[PropertiesController],providers:[PropertiesService]}) export class PropertiesModule {}
