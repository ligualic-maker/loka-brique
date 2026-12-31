import {BadRequestException,Body,Controller,ForbiddenException,Get,Header,Module,NotFoundException,OnModuleDestroy,Param,ParseUUIDPipe,Post,Res,UploadedFile,UseGuards,UseInterceptors} from '@nestjs/common';
import {FileInterceptor} from '@nestjs/platform-express';
import {memoryStorage} from 'multer';
import {IsIn,IsOptional,IsString,MaxLength} from 'class-validator';
import {Pool} from 'pg';
import type {Response} from 'express';
import {AuthGuard,Claims,CurrentUser} from './auth/auth.guard';
import {AuthModule} from './auth/auth';
class Review { @IsIn(['approved','rejected']) status!:string; @IsOptional() @IsString() @MaxLength(1000) reason?:string; }
@Controller('documents') @UseGuards(AuthGuard)
class DocumentsController implements OnModuleDestroy {
 private db=new Pool({connectionString:process.env.DATABASE_URL});
 async onModuleDestroy(){await this.db.end();}
 private async admin(u:Claims){const r=await this.db.query("SELECT 1 FROM users WHERE id=$1 AND role='admin'",[u.sub]);if(!r.rowCount)throw new ForbiddenException();}
 @Get('property/:id') async mine(@Param('id',ParseUUIDPipe) id:string,@CurrentUser() u:Claims){
 const p=await this.db.query('SELECT 1 FROM properties WHERE id=$1 AND owner_id=$2',[id,u.sub]);if(!p.rowCount)throw new NotFoundException();
 return (await this.db.query('SELECT id,filename,mime,status,reason,created_at FROM verification_documents WHERE property_id=$1 AND owner_id=$2 ORDER BY created_at DESC',[id,u.sub])).rows;
 }
 @Post('property/:id') @UseInterceptors(FileInterceptor('document',{storage:memoryStorage(),limits:{fileSize:5*1024*1024,files:1}}))
 async upload(@Param('id',ParseUUIDPipe) id:string,@CurrentUser() u:Claims,@UploadedFile() f:Express.Multer.File){
 if(!f)throw new BadRequestException('Sélectionnez un fichier.');
 const b=f.buffer;const pdf=b.subarray(0,5).toString()==='%PDF-';const jpg=b[0]===255&&b[1]===216&&b[2]===255;const png=b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 const mime=pdf?'application/pdf':jpg?'image/jpeg':png?'image/png':null;if(!mime||mime!==f.mimetype)throw new BadRequestException('PDF, JPEG ou PNG uniquement.');
 const c=await this.db.connect();try{await c.query('BEGIN');const p=await c.query("SELECT id FROM properties WHERE id=$1 AND owner_id=$2 AND status IN ('draft','pending_review') FOR UPDATE",[id,u.sub]);if(!p.rowCount)throw new NotFoundException('Annonce non modifiable.');
 const r=await c.query("INSERT INTO verification_documents(property_id,owner_id,filename,mime,data) VALUES($1,$2,$3,$4,$5'pending') RETURNING id,status,created_at",[id,u.sub,f.originalname.replace(/[\\/\r\n]/g,'_').slice(0,200)||'document',mime,b]);await c.query('COMMIT');return r.rows[0];}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 @Get('admin/pending') async pending(@CurrentUser() u:Claims){await this.admin(u);return (await this.db.query("SELECT d.id,d.property_id,d.filename,d.mime,d.created_at,p.title FROM verification_documents d JOIN properties p ON p.id=d.property_id WHERE d.status='pending' ORDER BY d.created_at LIMIT 100")).rows;}
 @Get(':id/file') async file(@Param('id',ParseUUIDPipe) id:string,@CurrentUser() u:Claims,@Res() res:Response){await this.admin(u);const r=await this.db.query('SELECT mime,data FROM verification_documents WHERE id=$1',[id]);if(!r.rowCount)throw new NotFoundException();res.setHeader('Content-Type',r.rows[0].mime);res.setHeader('Content-Disposition','inline');res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');res.send(r.rows[0].data);}
 @Post(':id/review') async review(@Param('id',ParseUUIDPipe) id:string,@CurrentUser() u:Claims,@Body() d:Review){await this.admin(u);if(d.status==='rejected'&&!d.reason?.trim())throw new BadRequestException('Motif requis.');
 const r=await this.db.query("UPDATE verification_documents SET status=$2,reviewed_by=$3,reason=$4 WHERE id=$1 AND status='pending' RETURNING id,status",[id,d.status,u.sub,d.reason?.trim()||null]);if(!r.rowCount)throw new BadRequestException('Document introuvable ou déjà traité.');return r.rows[0];}
}
@Module({imports:[AuthModule],controllers:[DocumentsController]}) export class DocumentsModule {}
