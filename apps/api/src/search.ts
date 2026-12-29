import {BadRequestException, Controller, Get, Header, Injectable, Module, OnModuleDestroy, Query} from '@nestjs/common';
import {Type} from 'class-transformer';
import {IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min} from 'class-validator';
import {Pool} from 'pg';
export class SearchFilters {
 @IsOptional() @IsString() @MaxLength(120) q?:string;
 @IsOptional() @IsString() @MaxLength(100) commune?:string;
 @IsOptional() @IsString() @MaxLength(100) neighborhood?:string;
 @IsOptional() @IsIn(['sale','rent']) transactionType?:string;
 @IsOptional() @IsIn(['studio','apartment','house','duplex','land','commercial']) propertyType?:string;
 @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(1000000000000) minPrice?:number;
 @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(1000000000000) maxPrice?:number;
 @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(100) bedrooms?:number;
 @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100000000) minArea?:number;
}
class SearchDto extends SearchFilters {
 @IsOptional() @IsIn(['recent','price_asc','price_desc']) sort='recent';
 @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(10000) page=1;
}
class MapDto extends SearchFilters {
 @Type(()=>Number) @IsNumber() @Min(-180) @Max(180) west!:number;
 @Type(()=>Number) @IsNumber() @Min(-90) @Max(90) south!:number;
 @Type(()=>Number) @IsNumber() @Min(-180) @Max(180) east!:number;
 @Type(()=>Number) @IsNumber() @Min(-90) @Max(90) north!:number;
}
export function buildFilters(q:SearchFilters){if(q.minPrice!==undefined&&q.maxPrice!==undefined&&q.minPrice>q.maxPrice)throw new BadRequestException('Budget minimum supérieur au maximum');
 const values:unknown[]=[]; const where=["p.status='published'"]; const add=(sql:string,v:unknown)=>{values.push(v);where.push(sql.replace('?',`$${values.length}`));};
 if(q.q?.trim())add("p.search_document @@ websearch_to_tsquery('french',loka_unaccent(?))",q.q.trim());
 if(q.commune?.trim())add('lower(loka_unaccent(p.commune))=lower(loka_unaccent(?))',q.commune.trim());
 if(q.neighborhood?.trim())add('lower(loka_unaccent(p.neighborhood))=lower(loka_unaccent(?))',q.neighborhood.trim());
 for(const [v,s] of [[q.transactionType,'p.transaction_type=?'],[q.propertyType,'p.property_type=?'],[q.minPrice,'p.price_xof>=?'],[q.maxPrice,'p.price_xof<=?'],[q.bedrooms,'p.bedrooms>=?'],[q.minArea,'p.area_m2>=?']] as const)if(v!==undefined)add(s,v);
 return {values,where};
}
@Injectable() class SearchService extends Pool implements OnModuleDestroy {
 constructor(){super({connectionString:process.env.DATABASE_URL});} async onModuleDestroy(){await this.end();}
 async map(q:MapDto){
 if(q.west>=q.east||q.south>=q.north||q.east-q.west>3||q.north-q.south>3)throw new BadRequestException('Zone invalide ou trop étendue');
 const {values,where}=buildFilters(q); const i=values.length+1;
 const r=await this.query(`WITH bounds AS (SELECT ST_MakeEnvelope($${i},$${i+1},$${i+2},$${i+3},4326) AS box)
 SELECT COALESCE((SELECT lv.status='verified' FROM listing_verifications lv WHERE lv.property_id=p.id),false) AS verified,p.id,p.title,p.commune,p.neighborhood,p.price_xof AS "priceXof",p.transaction_type AS "transactionType",p.property_type AS "propertyType",
 ST_X(p.map_location::geometry) AS longitude,ST_Y(p.map_location::geometry) AS latitude
 FROM properties p CROSS JOIN bounds b WHERE ${where.join(' AND ')} AND p.map_location IS NOT NULL
 AND p.map_location && b.box::geography AND ST_Covers(b.box,p.map_location::geometry)
 ORDER BY p.created_at DESC,p.id DESC LIMIT 301`,[...values,q.west,q.south,q.east,q.north]);
 return {items:r.rows.slice(0,300),truncated:r.rows.length>300};
 }
 async search(q:SearchDto){if(q.minPrice!==undefined&&q.maxPrice!==undefined&&q.minPrice>q.maxPrice)throw new BadRequestException('Budget minimum supérieur au maximum');
 const {values,where}=buildFilters(q);
 const order={recent:'p.created_at DESC,p.id DESC',price_asc:'p.price_xof ASC,p.id ASC',price_desc:'p.price_xof DESC,p.id DESC'}[q.sort];
 const r=await this.query(`SELECT COALESCE((SELECT lv.status='verified' FROM listing_verifications lv WHERE lv.property_id=p.id),false) AS verified,p.id,p.title,p.commune,p.neighborhood,p.transaction_type AS "transactionType",p.property_type AS "propertyType",p.price_xof AS "priceXof",p.bedrooms,p.area_m2 AS "areaM2",p.created_at AS "createdAt",(SELECT id FROM property_photos ph WHERE ph.property_id=p.id ORDER BY ph.position,ph.id LIMIT 1) AS "photoId" FROM properties p WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 21 OFFSET $${values.length+1}`,[...values,(q.page-1)*20]);
 return {items:r.rows.slice(0,20),page:q.page,hasMore:r.rows.length>20};}
}
@Controller('search') class SearchController {constructor(private s:SearchService){} @Get('properties') search(@Query() q:SearchDto){return this.s.search(q);} @Get('map') @Header('Cache-Control','no-store') map(@Query() q:MapDto){return this.s.map(q);}}
@Module({controllers:[SearchController],providers:[SearchService]}) export class SearchModule {}
