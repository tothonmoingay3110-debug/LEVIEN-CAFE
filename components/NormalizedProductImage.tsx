"use client";
import presentations from '@/lib/drink-presentations.json';

type Props = { src: string; alt: string; normalize: boolean };
export function hasDrinkPresentation(name: string) { return Object.hasOwn(presentations,name.toLowerCase().replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ').trim()); }

// Preserve the source photo and its color on every screen size.
export default function NormalizedProductImage({ src, alt, normalize }: Props) {
  const key=alt.toLowerCase().replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ').trim();
  const presentation=normalize?(presentations as Record<string,{src:string;x:number;y:number;width:number;height:number;naturalWidth:number;naturalHeight:number}>)[key]:undefined;
  if(presentation) return <svg className="normalizedProductImage ready drinkProductPhoto" role="img" aria-label={alt} viewBox={`${presentation.x} ${presentation.y} ${presentation.width} ${presentation.height}`} preserveAspectRatio="xMidYMid meet"><image href={presentation.src} width={presentation.naturalWidth} height={presentation.naturalHeight}/></svg>;
  return <img className={`normalizedProductImage ready${normalize ? " drinkProductPhoto" : ""}`} src={src} alt={alt} loading="lazy" decoding="async" />;
}
