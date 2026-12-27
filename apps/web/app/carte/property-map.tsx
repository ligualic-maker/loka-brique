'use client';
import {useEffect,useRef,useState} from 'react';
import maplibregl,{GeoJSONSource,Map as MapLibreMap,Popup} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
type Item={id:string;title:string;commune:string;neighborhood:string|null;priceXof:string;transactionType:string;propertyType:string;latitude:number;longitude:number};
const money=(p:Item)=>Number(p.priceXof).toLocaleString('fr-CI')+' FCFA · '+(p.transactionType==='rent'?'Location':'Vente');
export default function PropertyMap({filters}:{filters:string}){
 const container=useRef<HTMLDivElement>(null),mapRef=useRef<MapLibreMap|null>(null),filterRef=useRef(filters),itemsRef=useRef<Item[]>([]),refreshRef=useRef<()=>void>(()=>{});
 const [items,setItems]=useState<Item[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[mapError,setMapError]=useState(''),[truncated,setTruncated]=useState(false),[visibleCount,setVisibleCount]=useState(30);
 useEffect(()=>{filterRef.current=filters;refreshRef.current();},[filters]);
 useEffect(()=>{
  if(!container.current)return;
  let alive=true,timer:ReturnType<typeof setTimeout>,initial:ReturnType<typeof setTimeout>,controller:AbortController|null=null;
  const map=new maplibregl.Map({container:container.current,style:process.env.NEXT_PUBLIC_MAP_STYLE_URL||'https://tiles.openfreemap.org/styles/liberty',center:[-4.0083,5.35995],zoom:11,minZoom:8,maxZoom:18,attributionControl:{compact:true}});
  mapRef.current=map;map.addControl(new maplibregl.NavigationControl(),'top-right');
  function render(data:Item[]){const source=map.getSource('properties') as GeoJSONSource|undefined;if(source)source.setData({type:'FeatureCollection',features:data.map(p=>({type:'Feature',id:p.id,properties:{id:p.id},geometry:{type:'Point',coordinates:[p.longitude,p.latitude]}}))});}
  async function refresh(){
   if(!alive)return;const b=map.getBounds();if(!b)return;
   controller?.abort();const c=new AbortController();controller=c;
   const west=Math.max(-180,b.getWest()),east=Math.min(180,b.getEast()),south=Math.max(-90,b.getSouth()),north=Math.min(90,b.getNorth());
   if(west>=east||south>=north||east-west>3||north-south>3){setItems([]);setVisibleCount(30);itemsRef.current=[];setError('Zoomez davantage pour rechercher dans cette zone.');setLoading(false);setTruncated(false);render([]);return;}
   const p=new URLSearchParams(filterRef.current);for(const [k,v] of Object.entries({west,east,south,north}))p.set(k,String(v));
   setLoading(true);setError('');
   try{const r=await fetch('/api/v1/search/map?'+p,{signal:c.signal});if(!r.ok)throw new Error('Impossible de charger les annonces de cette zone. Vérifiez les filtres ou réessayez.');const d=await r.json();if(!alive||c.signal.aborted)return;itemsRef.current=d.items;setItems(d.items);setVisibleCount(30);setTruncated(d.truncated);render(d.items);}
   catch(e){if(alive&&!c.signal.aborted){setError((e as Error).message);setItems([]);setVisibleCount(30);itemsRef.current=[];setTruncated(false);render([]);}}
   finally{if(alive&&!c.signal.aborted)setLoading(false);}
  }
  refreshRef.current=()=>{clearTimeout(timer);timer=setTimeout(refresh,300);};
  map.on('load',()=>{
   if(!alive)return;
   map.addSource('properties',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
   map.addLayer({id:'properties',type:'circle',source:'properties',paint:{'circle-radius':8,'circle-color':'#1463ff','circle-stroke-color':'#ffffff','circle-stroke-width':2}});
   render(itemsRef.current);refreshRef.current();
  });
  map.on('moveend',()=>refreshRef.current());
  map.on('error',()=>{if(alive)setMapError('Le fond de carte peut être indisponible. La liste des annonces reste accessible.');});
  map.on('click',e=>{
   if(!map.getLayer('properties'))return;const id=map.queryRenderedFeatures(e.point,{layers:['properties']})[0]?.properties?.id;const item=itemsRef.current.find(p=>p.id===id);if(!item)return;
   const content=document.createElement('div'),title=document.createElement('strong'),price=document.createElement('p'),link=document.createElement('a');
   title.textContent=item.title;price.textContent=money(item);link.textContent='Voir l’annonce';link.href='/biens/'+encodeURIComponent(item.id);content.append(title,price,link);
   new Popup().setLngLat([item.longitude,item.latitude]).setDOMContent(content).addTo(map);
  });
  initial=setTimeout(()=>{if(alive){map.resize();refreshRef.current();}},100);
  return()=>{alive=false;clearTimeout(timer);clearTimeout(initial);controller?.abort();mapRef.current=null;refreshRef.current=()=>{};map.remove();};
 },[]);
 return <section aria-label="Carte et annonces"><div ref={container} className="property-map" aria-label="Carte interactive des biens"/>{mapError&&<p role="status">{mapError}</p>}{loading&&<p role="status">Recherche dans la zone…</p>}{error&&<p role="alert">{error}</p>}{!loading&&!error&&<p role="status">{truncated?'Plus de 300 annonces : zoomez pour affiner.':`${items.length} annonce(s) dans cette zone.`}</p>}{!loading&&!error&&!items.length&&<p>Aucune annonce géolocalisée ici. Déplacez la carte ou modifiez les filtres.</p>}<h2>Annonces visibles</h2><p>La liste est utilisable sans interagir avec la carte. Les points peuvent être partagés par plusieurs annonces.</p>{items.slice(0,visibleCount).map(p=><article key={p.id}><h3><a href={'/biens/'+encodeURIComponent(p.id)}>{p.title}</a></h3><p>{p.commune}{p.neighborhood?' · '+p.neighborhood:''}</p><strong>{money(p)}</strong></article>)}{items.length>visibleCount&&<button onClick={()=>setVisibleCount(n=>n+30)}>Afficher 30 annonces de plus</button>}</section>;
}
