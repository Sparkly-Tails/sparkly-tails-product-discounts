/** The values of a request body by name, numbers written as text; anything that is not text or a number is left out. */
export function readBodyValues({ body }: { body: unknown }): Record<string, string> {
  const usable = Object.entries(Object(body)).filter(([, value]) => ['string', 'number'].includes(typeof value))
  return Object.fromEntries(usable.map(([name, value]) => [name, String(value)]))
}
