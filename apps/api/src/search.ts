import {BadRequestException, Controller, Get, Injectable, Module, OnModuleDestroy, Query} from '@nestjs/common';
import {Type} from 'class-transformer';
import {IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min} from 'class-validator';
import {Pool} from 'pg';
class SearchDto {
 @IsOptional() @IsString() @MaxLength(120) q?:string;
 @IsOptional() @IsString() @MaxLength(100) commune?:string;
 @IsOptional() @IsString() @MaxLength(100) neighborhood?:string;
 @IsOptional() @IsIn(['sale','rent']) transactionType?:string;
 @IsOptional() @IsIn(['studio','apartment','house','duplex','land','commercial']) propertyType?:string;
 @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(1000000000000) minPrice?:number;
 @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(1000000000000) maxPrice?:number;
 @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(100) bedrooms?:number;
 @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100000000) minArea?:number;
 @IsOptional() @IsIn(['recent','price_asc','price_desc']) sort='recent';
 @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(10000) page=1;
}
@Injectable() class SearchService extends Pool implements OnModuleDestroy {
 constructor(){super({connectionString:process.env.DATABASE_URL});} async onModuleDestroy(){await this.end();}
 async search(q:SearchDto){if(q.minPrice!==undefined&&q.maxPrice!==undefined&&q.minPrice>q.maxPrice)throw new BadRequestException('Budget minimum supérieur au maximum');
 const values:unknown[]=[]; const where=["p.status='published'"]; const add=(sql:string,v:unknown)=>{values.push(v);where.push(sql.replace('?',`$${values.length}`));};
 if(q.q?.trim())add("p.search_document @@ websearch_to_tsquery('french',loka_unaccent(?))",q.q.trim());
 if(q.commune?.trim())add('lower(loka_unaccent(p.commune))=lower(loka_unaccent(?))',q.commune.trim());
 if(q.neighborhood?.trim())add('lower(loka_unaccent(p.neighborhood))=lower(loka_unaccent(?))',q.neighborhood.trim());
 for(const [v,s] of [[q.transactionType,'p.transaction_type=?'],[q.propertyType,'p.property_type=?'],[q.minPrice,'p.price_xof>=?'],[q.maxPrice,'p.price_xof<=?'],[q.bedrooms,'p.bedrooms>=?'],[q.minArea,'p.area_m2>=?']] as const)if(v!==undefined)add(s,v);
 const order={recent:'p.created_at DESC,p.id DESC',price_asc:'p.price_xof ASC,p.id ASC',price_desc:'p.price_xof DESC,p.id DESC'}[q.sort];
 const r=await this.query(`SELECT p.id,p.title,p.commune,p.neighborhood,p.transaction_type AS "transactionType",p.property_type AS "propertyType",p.price_xof AS "priceXof",p.bedrooms,p.area_m2 AS "areaM2",p.created_at AS "createdAt",(SELECT id FROM property_photos ph WHERE ph.property_id=p.id ORDER BY ph.position,ph.id LIMIT 1) AS "photoId" FROM properties p WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 21 OFFSET $${values.length+1}`,[...values,(q.page-1)*20]);
 return {items:r.rows.slice(0,20),page:q.page,hasMore:r.rows.length>20};}
}
@Controller('search') class SearchController {constructor(private s:SearchService){} @Get('properties') search(@Query() q:SearchDto){return this.s.search(q);}}
@Module({controllers:[SearchController],providers:[SearchService]}) export class SearchModule {}
