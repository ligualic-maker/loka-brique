'use client';
import Documents from './documents';
import {useEffect,useState} from 'react';
type Item={id:string;title:string;created_at:string};
export default function Admin(){
 const [token,setToken]=useState(''),[items,setItems]=useState<Item[]>([]),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [checks,setChecks]=useState({identity:false,property:false,photos:false,availability:false});
 const [reason,setReason]=useState('Vérification effectuée');
 const [reports,setReports]=useState<any[]>([]);
 async function call(path:string,options:RequestInit={}){const r=await fetch('/api/v1/trust'+path,{...options,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,...(options.headers||{})}});const data=await r.json().catch(()=>null);if(!r.ok)throw new Error(data?.message||'Erreur '+r.status);return data;}
 async function load(t=token){try{setItems(await call('/queue',{headers:{Authorization:'Bearer '+t}}));}catch(e){setError((e as Error).message);}}
 useEffect(()=>{const t=sessionStorage.getItem('loka_access')||'';setToken(t);if(t)load(t);},[]);
 useEffect(()=>{if(token)call('/admin/reports',{headers:{Authorization:'Bearer '+token}}).then(setReports).catch(()=>{})},[token]);
 async function actReport(id:string,action:string){try{await call('/admin/reports/'+id+'/'+action,{method:'POST',headers:{Authorization:'Bearer '+token}});setReports(reports.filter(r=>r.id!==id));setNotice(action==='remove'?'Annonce retirée.':'Signalement ignoré.')}catch(e:any){setError(e.message)}}
 async function review(id:string,decision:string){setBusy(true);setError('');setNotice('');try{await call('/properties/'+id+'/review',{method:'POST',body:JSON.stringify({decision,...checks,reason})});setNotice(decision==='verified'?'Annonce publiée':'Annonce rejetée');await load();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 if(!token)return <main><a href="/">LOKA</a><h1>Modération</h1><p>Connectez-vous avec le compte admin.</p><a href="/connexion">Se connecter</a></main>;
 return <main>
  <a href="/">Dmarcheur</a>
  <h1>Annonces à vérifier</h1>
  {error&&<p role="alert">{error}</p>}
  {notice&&<p role="status">{notice}</p>}
  <fieldset><legend>Contrôles effectués</legend>
   <label><input type="checkbox" checked={checks.identity} onChange={e=>setChecks({...checks,identity:e.target.checked})}/> Identité du propriétaire</label>
   <label><input type="checkbox" checked={checks.property} onChange={e=>setChecks({...checks,property:e.target.checked})}/> Bien existant</label>
   <label><input type="checkbox" checked={checks.photos} onChange={e=>setChecks({...checks,photos:e.target.checked})}/> Photos réelles</label>
   <label><input type="checkbox" checked={checks.availability} onChange={e=>setChecks({...checks,availability:e.target.checked})}/> Encore disponible</label>
  </fieldset>
  <label>Motif<input value={reason} onChange={e=>setReason(e.target.value)} maxLength={1000}/></label>
  {items.length===0&&<p>Aucune annonce en attente.</p>}
  {items.map(p=><article key={p.id}><h2>{p.title}</h2><p>{new Date(p.created_at).toLocaleString('fr-CI')}</p><p><strong>Propriétaire :</strong> {(p as any).owner_name} · {(p as any).owner_phone} · {(p as any).owner_email}</p><p>{(p as any).property_type} · {(p as any).transaction_type} · {(p as any).commune} {(p as any).neighborhood} {(p as any).landmark}</p><p>{(p as any).price_xof} FCFA · {(p as any).bedrooms} ch · {(p as any).bathrooms} sdb · {(p as any).area_m2} m²</p><p>{(p as any).description}</p><div>{(((p as any).photo_ids)||[]).map((id:string)=><img key={id} src={'/api/v1/photos/'+id} alt="" style={{width:120,height:90,objectFit:'cover',marginRight:8}} />)}</div>
   <Documents property={p.id} token={token}/>{!(Number(p.approved_documents)>0)&&<p>Validation bloquée : aucun justificatif approuvé.</p>}<button disabled={busy||!(Number(p.approved_documents)>0)} onClick={()=>review(p.id,'verified')}>Valider et publier</button>
   <button disabled={busy} onClick={()=>review(p.id,'rejected')}>Rejeter</button>
  </article>)}
  <h2>Signalements</h2>{reports.length===0&&<p>Aucun signalement.</p>}{reports.map(r=><article key={r.id}><h3>{r.title}</h3><p>{new Date(r.created_at).toLocaleString('fr-CI')}</p><p><strong>{r.reason}</strong></p><p>{r.details}</p></article>)}
  {reports.map(r=><p key={'actions-'+r.id}><button onClick={()=>actReport(r.id,'dismiss')}>Ignorer le signalement : {r.title}</button> <button onClick={()=>actReport(r.id,'remove')}>Retirer l'annonce : {r.title}</button></p>)}
 </main>;
}
