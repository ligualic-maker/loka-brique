'use client';
import {FormEvent,useEffect,useState} from 'react';
type Property={id:string;title:string;priceXof:string;commune:string;status:string};
const labels:Record<string,string>={parking:'Parking',forage:'Forage',security:'Sécurité',air_conditioning:'Climatisation',fiber:'Fibre',generator:'Groupe électrogène'};
export default function Publish(){
const [token,setToken]=useState(""),[items,setItems]=useState<Property[]>([]),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
async function call(path:string,options:RequestInit={}){const r=await fetch('/api/v1/properties'+path,{...options,headers:{Authorization:'Bearer '+sessionStorage.getItem('loka_access'),...(options.body?{'Content-Type':'application/json'}:{}),...options.headers}});const d=await r.json();if(!r.ok)throw new Error(Array.isArray(d.message)?d.message.join(', '):d.message||'Erreur');return d;}
async function load(){try{setItems(await call('/mine'));}catch(e){setError((e as Error).message);}}
useEffect(()=>{const t=sessionStorage.getItem('loka_access');if(t){setToken(t);load();}},[]);
async function save(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget;setBusy(true);setError("");setNotice("");const f=new FormData(form);const d:Record<string,unknown>={title:f.get('title'),description:f.get('description'),transactionType:f.get('transactionType'),propertyType:f.get('propertyType'),priceXof:Number(f.get('priceXof')),commune:f.get('commune'),neighborhood:f.get('neighborhood'),landmark:f.get('landmark'),amenities:f.getAll('amenities')};for(const k of ['bedrooms','bathrooms','areaM2','latitude','longitude'])if(f.get(k)!="")d[k]=Number(f.get(k));try{await call("",{method:'POST',body:JSON.stringify(d)});setNotice('Bien enregistré en brouillon.');form.reset();await load();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
async function upload(id:string,files:FileList|null){if(!files?.length)return;setError("");try{const data=new FormData();Array.from(files).forEach(f=>data.append('photos',f));const r=await fetch('/api/v1/properties/'+id+'/photos',{method:'POST',headers:{Authorization:'Bearer '+sessionStorage.getItem('loka_access')},body:data});if(!r.ok){const d=await r.json();throw new Error(d.message||'Erreur de téléchargement');}setNotice('Photos enregistrées.');}catch(e){setError((e as Error).message);}}
async function submit(id:string){setError("");try{await call('/'+id+'/submit',{method:'POST'});setNotice('Annonce envoyée pour vérification.');await load();}catch(e){setError((e as Error).message);}}
if(!token)return <main><a href="/auth">Se connecter</a><h1>Publier un bien</h1><p>Connectez-vous pour créer votre annonce. Si votre session a expiré, renouvelez-la depuis la page de connexion.</p></main>;
return <main><a href="/">LOKA.</a><h1>Publier un bien</h1>{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}<form onSubmit={save}>
<label>Titre<input name="title" required minLength={5} maxLength={150}/></label>
<label>Type de transaction<select name="transactionType" required><option value="rent">Location</option><option value="sale">Vente</option></select></label>
<label>Type de bien<select name="propertyType" required>{Object.entries({studio:'Studio',apartment:'Appartement',house:'Maison / Villa',duplex:'Duplex',land:'Terrain',commercial:'Local commercial'}).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
<label>Prix en FCFA<input name="priceXof" type="number" min="0" max="1000000000000" step="1" required/></label>
<label>Commune<input name="commune" required minLength={2} maxLength={100}/></label>
<label>Quartier<input name="neighborhood" maxLength={100}/></label><label>Repère local<input name="landmark" maxLength={200}/></label>
<label>Chambres<input name="bedrooms" type="number" min="0" max="100"/></label><label>Salles d'eau<input name="bathrooms" type="number" min="0" max="100"/></label><label>Surface en m²<input name="areaM2" type="number" min="0.01" step="0.01"/></label>
<label>Latitude (facultative)<input name="latitude" type="number" min="-90" max="90" step="any"/></label><label>Longitude (facultative)<input name="longitude" type="number" min="-180" max="180" step="any"/></label>
<fieldset><legend>Commodités</legend>{Object.entries(labels).map(([k,v])=><label key={k}><input type="checkbox" name="amenities" value={k}/>{v}</label>)}</fieldset>
<label>Description<textarea name="description" maxLength={5000}/></label><button disabled={busy}>Créer le brouillon</button></form>
<h2>Mes annonces</h2>{items.map(p=><article key={p.id}><h3>{p.title}</h3><p>{Number(p.priceXof).toLocaleString('fr-CI')} FCFA · {p.commune}</p><p>{p.status}</p>{p.status==='draft'&&<label>Ajouter des photos<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e=>upload(p.id,e.target.files)}/></label>}{p.status==='draft'&&<button onClick={()=>submit(p.id)}>Soumettre pour vérification</button>}</article>)}
</main>;
}
