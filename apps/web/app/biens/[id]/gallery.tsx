'use client';
import {useState} from 'react';
export type Photo={id:string;position:number;width:number;height:number};
export default function Gallery({photos}:{photos:Photo[]}){const [i,setI]=useState(0);if(!photos.length)return <p>Aucune photo disponible.</p>;const p=photos[i];return <section aria-label="Galerie de photos"><img src={(process.env.NEXT_PUBLIC_API_URL||'/api/v1')+'/photos/'+p.id} alt={'Photo '+(i+1)+' du bien'} width={p.width} height={p.height} style={{width:'100%',maxWidth:720,height:'auto',maxHeight:500,objectFit:'contain'}} loading="lazy"/><p>Photo {i+1} sur {photos.length}</p><button type="button" disabled={i===0} onClick={()=>setI(i-1)}>Précédente</button><button type="button" disabled={i===photos.length-1} onClick={()=>setI(i+1)}>Suivante</button></section>;}
