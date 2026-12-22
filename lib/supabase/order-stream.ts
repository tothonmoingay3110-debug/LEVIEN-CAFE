import { postgresOrderStream } from '@/lib/postgres/order-stream';

type OrderStreamOptions = { filter?: string; channelPrefix: 'admin-orders' | 'tracked-order' | 'order-display' };
export function createOrderEventStream(request: Request, options: OrderStreamOptions) {
  return postgresOrderStream(request, options.filter);
}
