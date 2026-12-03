/** Encodage de l'invitation : JSON en UTF-8, puis base64url sans remplissage, écrit à la main pour marcher à l'identique sous Node et au navigateur. */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const VALEUR = new Map([...ALPHABET].map((c, i) => [c, i] as const));

export function versBase64url(octets: Uint8Array): string {
  let s = '';
  for (let i = 0; i < octets.length; i += 3) {
    const a = octets[i] as number;
    const b = octets[i + 1];
    const c = octets[i + 2];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    s += ALPHABET[(n >> 18) & 63];
    s += ALPHABET[(n >> 12) & 63];
    if (b !== undefined) s += ALPHABET[(n >> 6) & 63];
    if (c !== undefined) s += ALPHABET[n & 63];
  }
  return s;
}

/** null si la chaîne n'est pas du base64url valide. */
export function depuisBase64url(texte: string): Uint8Array | null {
  if (texte.length % 4 === 1) return null;
  const octets: number[] = [];
  let tampon = 0;
  let bits = 0;
  for (const c of texte) {
    const v = VALEUR.get(c);
    if (v === undefined) return null;
    tampon = ((tampon << 6) | v) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      octets.push((tampon >> bits) & 0xff);
    }
  }
  return Uint8Array.from(octets);
}

export function encoderTexte(texte: string): string {
  return versBase64url(new TextEncoder().encode(texte));
}

/** null si l'entrée n'est pas du base64url d'un texte UTF-8 valide. */
export function decoderTexte(code: string): string | null {
  const octets = depuisBase64url(code);
  if (!octets) return null;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(octets);
  } catch {
    return null;
  }
}
