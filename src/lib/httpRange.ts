// Interprète l'en-tête Range (RFC 7233, une seule plage) :
// - null : en-tête absent ou mal formé, on renvoie le fichier complet (200)
// - 'invalid' : plage non satisfaisable (416)
export function parseRange(header: string | null, size: number): { start: number; end: number } | 'invalid' | null {
    if (!header) return null;

    const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
    if (!match || (match[1] === '' && match[2] === '')) return null;

    let start: number;
    let end: number;

    if (match[1] === '') {
        // Plage suffixe "bytes=-N" : les N derniers octets
        const suffixLength = parseInt(match[2], 10);
        if (suffixLength === 0) return 'invalid';
        start = Math.max(size - suffixLength, 0);
        end = size - 1;
    } else {
        start = parseInt(match[1], 10);
        end = match[2] === '' ? size - 1 : Math.min(parseInt(match[2], 10), size - 1);
    }

    if (start >= size || start > end) return 'invalid';

    return { start, end };
}
