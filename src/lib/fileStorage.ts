import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { NextRequest, NextResponse } from 'next/server';
import { parseRange } from '@/lib/httpRange';

// path.basename empêche toute tentative de traversée de répertoire (../..)
export function resolveStoredPath(dir: string, fileName: string): string {
    return path.join(dir, path.basename(fileName));
}

// Supprime un fichier stocké ; un fichier déjà absent n'est pas une erreur
export async function removeStoredFile(dir: string, fileName: string): Promise<void> {
    await fs.promises.unlink(resolveStoredPath(dir, fileName)).catch(() => {});
}

// Vérifie la signature d'un fichier (ex. "%PDF-") : l'extension seule ne prouve rien
export async function fileStartsWith(filePath: string, signature: string): Promise<boolean> {
    const handle = await fs.promises.open(filePath, 'r');
    try {
        const buffer = Buffer.alloc(signature.length);
        const { bytesRead } = await handle.read(buffer, 0, signature.length, 0);
        return bytesRead === signature.length && buffer.toString('latin1') === signature;
    } finally {
        await handle.close();
    }
}

// Sert un fichier en gérant les requêtes partielles (Range) : 200, 206 ou 416
export async function streamFile(
    request: NextRequest,
    filePath: string,
    contentType: string,
    extraHeaders: Record<string, string> = {}
): Promise<NextResponse> {
    let stat;
    try {
        stat = await fs.promises.stat(filePath);
    } catch {
        return NextResponse.json({ error: 'Fichier introuvable' }, { status: 404 });
    }

    const range = parseRange(request.headers.get('range'), stat.size);

    if (range === 'invalid') {
        return new NextResponse(null, {
            status: 416,
            headers: { 'Content-Range': `bytes */${stat.size}` },
        });
    }

    const headers: Record<string, string> = {
        ...extraHeaders,
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
    };

    if (!range) {
        const stream = Readable.toWeb(fs.createReadStream(filePath)) as unknown as ReadableStream;
        return new NextResponse(stream, {
            status: 200,
            headers: { ...headers, 'Content-Length': String(stat.size) },
        });
    }

    const { start, end } = range;
    const stream = Readable.toWeb(fs.createReadStream(filePath, { start, end })) as unknown as ReadableStream;

    return new NextResponse(stream, {
        status: 206,
        headers: {
            ...headers,
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Content-Length': String(end - start + 1),
        },
    });
}
