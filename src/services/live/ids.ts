/**
 * Database ids are UUIDs. Records created in the browser may carry short ids ("q12", "a", "s3").
 * dbId() turns any app id into the UUID the database uses for it: a UUID stays as it is, anything
 * else becomes a stable UUID derived from the id, so the same record always maps to the same row
 * and references between records (test → questions, question → options) stay consistent.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string) => UUID.test(s);

/** 128-bit string hash (cyrb128), deterministic in every browser. */
function hash128(str: string): number[] {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4; h2 ^= h1; h3 ^= h1; h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

export function stableUuid(seed: string) {
  const hex = hash128(seed).map((n) => n.toString(16).padStart(8, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${'89ab'[parseInt(hex[16], 16) & 3]}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** kind: 'cat' | 'sub' | 'q' | 'o' | 't' | 'r' … keeps ids of different kinds apart. */
export const dbId = (kind: string, id: string) => (isUuid(id) ? id : stableUuid(`${kind}:${id}`));
/** Options are only unique within their question ("a", "b"…). */
export const dbOptionId = (questionId: string, optionId: string) => (isUuid(optionId) ? optionId : stableUuid(`o:${questionId}:${optionId}`));
