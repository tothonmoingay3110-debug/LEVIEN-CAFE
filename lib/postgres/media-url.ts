// Preserve original stored URLs for later image recovery, but never make the
// browser depend on the retired storage provider while images are deferred.
import recovered from './legacy-image-url-map.json';
export function deferredImages<T>(value: T): T {
  if (typeof value === 'string' && /^https:\/\/[^/]+\.supabase\.co\/storage\//i.test(value)) return ((recovered as Record<string,string>)[value] || '/images/product-placeholder.svg') as T;
  if (Array.isArray(value)) return value.map(deferredImages) as T;
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, deferredImages(child)])) as T;
  return value;
}
