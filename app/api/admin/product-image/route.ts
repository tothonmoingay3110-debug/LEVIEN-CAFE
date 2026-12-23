import { NextResponse } from 'next/server';
import { isSameOriginRequest } from '@/lib/request-security';
import { getStaffAccess } from '@/lib/staff-auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { readImage } from '@/lib/postgres/assets';

// Narrow, compare-and-set image update. Never saves the rest of the catalog.
export async function PATCH(request: Request) {
  if (!isSameOriginRequest(request)) return new Response(null,{status:403});
  const access=await getStaffAccess('manage_catalog');
  if (!access.staff) return new Response(null,{status:401});
  if (!access.allowed) return new Response(null,{status:403});
  const reader=request.body?.getReader();
  if(!reader) return new Response(null,{status:400});
  const chunks: Uint8Array[]=[];let size=0;
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>8192){await reader.cancel();return new Response(null,{status:413});}chunks.push(value);}
  const raw=Buffer.concat(chunks).toString('utf8');
  let body: Record<string,unknown>;
  try { body=JSON.parse(raw); } catch { return new Response(null,{status:400}); }
  if (!body || typeof body!=='object' || Array.isArray(body)) return new Response(null,{status:400});
  const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  const media=typeof body.image==='string'?body.image.match(/^\/api\/media\/([a-f0-9-]{36})$/i):null;
  if (typeof body.productId!=='string'||!uuid.test(body.productId)||!media||!uuid.test(media[1])||!(body.expectedImage===null||typeof body.expectedImage==='string'&&body.expectedImage.length<=2048)) return new Response(null,{status:400});
  try {
    if (!await readImage(media[1])) return NextResponse.json({error:'Upload not found.'},{status:400});
    let query=createAdminClient().from('products').update({image_url:body.image as string}).eq('id',body.productId);
    query=body.expectedImage===null?query.is('image_url',null):query.eq('image_url',body.expectedImage as string);
    const result=await query.select('id').maybeSingle();
    if(result.error) throw result.error;
    if(!result.data) return NextResponse.json({error:'Product image changed; reload before retrying.'},{status:409});
    return NextResponse.json({saved:true},{headers:{'Cache-Control':'no-store'}});
  } catch { return NextResponse.json({error:'Unable to update product image.'},{status:500}); }
}
