import { database } from '@/lib/postgres/data';
import { deferredImages } from '@/lib/postgres/media-url';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };
export async function GET() {
  if (process.env.DATABASE_PROVIDER !== 'postgres') return new Response(null, { status: 404 });
  try {
    const sql = database();
    const [content, categories, toppings, products, productToppings, combos, comboProducts, promotions] = await Promise.all([
      sql`select * from public.site_content where singleton_key='main' limit 1`,
      sql`select * from public.categories where active=true order by sort_order`,
      sql`select * from public.toppings where active=true order by name`,
      sql`select p.* from public.products p join public.categories c on c.id=p.category_id where p.active=true and c.active=true order by p.sort_order`,
      sql`select l.product_id,l.topping_id from public.product_toppings l join public.products p on p.id=l.product_id join public.toppings t on t.id=l.topping_id where p.active=true and t.active=true`,
      sql`select * from public.combos where active=true order by sort_order`,
      sql`select l.combo_id,l.product_id,l.position from public.combo_products l join public.combos c on c.id=l.combo_id join public.products p on p.id=l.product_id where c.active=true and p.active=true order by l.position`,
      sql`select * from public.promotions where active=true and (starts_on is null or starts_on<=current_date) and (ends_on is null or ends_on>=current_date) order by sort_order`,
    ]);
    return Response.json(deferredImages([content[0] || null, [...categories], [...toppings], [...products], [...productToppings], [...combos], [...comboProducts], [...promotions]]), { headers });
  } catch { return Response.json({ error: 'Unable to load menu.' }, { status: 503, headers }); }
}
