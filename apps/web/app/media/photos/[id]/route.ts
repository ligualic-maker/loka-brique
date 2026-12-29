import {NextResponse} from 'next/server';
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return new Response(null,{status:400});
 try{const base=process.env.API_INTERNAL_URL||'http://localhost:3001';const r=await fetch(`${base}/api/v1/photos/${id}`,{cache:'no-store'});if(!r.ok)return new Response(null,{status:r.status});const type=r.headers.get('content-type')||'';if(!type.startsWith('image/'))return new Response(null,{status:502});return new Response(r.body,{headers:{'Content-Type':type,'Cache-Control':'public, max-age=300'}});}catch{return new Response(null,{status:503});}
}
