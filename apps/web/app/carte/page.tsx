'use client';
import dynamic from 'next/dynamic';
import {FormEvent,Suspense} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
const PropertyMap=dynamic(()=>import('./property-map'),{ssr:false,loading:()=> <p>Chargement de la carte…</p>});
function Page(){
 const search=useSearchParams(),router=useRouter();
 const params=new URLSearchParams(search.toString());params.delete('page');params.delete('sort');
 const filters=params.toString();
 function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const data=new FormData(e.currentTarget),p=new URLSearchParams();for(const [k,v] of data)if(String(v).trim())p.set(k,String(v).trim());router.push('/carte?'+p.toString());}
 return <main><nav><a href="/">LOKA.</a><a href={'/recherche?'+filters}>Recherche en liste</a></nav><h1>Explorer sur la carte</h1><p>Seules les annonces publiées avec un point approximatif autorisé par leur propriétaire apparaissent.</p>
 <form key={filters} onSubmit={submit} className="map-filters">
 <label>Mot-clé<input name="q" defaultValue={params.get('q')||''}/></label>
 <label>Commune<input name="commune" defaultValue={params.get('commune')||''}/></label>
 <label>Quartier<input name="neighborhood" defaultValue={params.get('neighborhood')||''}/></label>
 <label>Transaction<select name="transactionType" defaultValue={params.get('transactionType')||''}><option value="">Toutes</option><option value="rent">Location</option><option value="sale">Vente</option></select></label>
 <label>Type<select name="propertyType" defaultValue={params.get('propertyType')||''}><option value="">Tous</option>{[['studio','Studio'],['apartment','Appartement'],['house','Maison'],['duplex','Duplex'],['land','Terrain'],['commercial','Local commercial']].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 <label>Budget min. (FCFA)<input name="minPrice" type="number" min="0" defaultValue={params.get('minPrice')||''}/></label><label>Budget max. (FCFA)<input name="maxPrice" type="number" min="0" defaultValue={params.get('maxPrice')||''}/></label>
 <label>Chambres min.<input name="bedrooms" type="number" min="0" defaultValue={params.get('bedrooms')||''}/></label><label>Surface min. (m²)<input name="minArea" type="number" min="1" defaultValue={params.get('minArea')||''}/></label><button>Appliquer les filtres</button></form>
 <PropertyMap filters={filters}/></main>;
}
export default function MapPage(){return <Suspense fallback={<p>Chargement…</p>}><Page/></Suspense>;}
