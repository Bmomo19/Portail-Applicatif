import fs from 'fs';
import { Readable } from 'stream';
import pool from '@/lib/db';
import { RowDataPacket } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';
import { ALLOWED_VIDEO_TYPES, resolveVideoPath } from '@/lib/campagneStorage';

// Interprète l'en-tête Range (RFC 7233, une seule plage) :
// - null : en-tête absent ou mal formé, on renvoie le fichier complet (200)
// - 'invalid' : plage non satisfaisable (416)
function parseRange(header: string | null, size: number): { start: number; end: number } | 'invalid' | null {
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

// GET - Diffuse le fichier vidéo d'une campagne.
// Accès conditionné à la présence d'un `viewId` valide, obtenu via POST /api/campagnes/[id]/view
// (formulaire nom/prénom/email obligatoire avant visionnage). Ce n'est pas une authentification :
// un id de vue est un entier séquentiel, donc devinable — voir la documentation du projet.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const viewId = request.nextUrl.searchParams.get('viewId');

        if (!viewId) {
            return NextResponse.json({ error: 'Accès refusé : formulaire de visionnage requis' }, { status: 403 });
        }

        const [viewRows] = await pool.execute<RowDataPacket[]>(
            'SELECT id FROM t_campagne_view WHERE id = ? AND videoId = ?',
            [viewId, id]
        );

        if (viewRows.length === 0) {
            return NextResponse.json({ error: 'Accès refusé : formulaire de visionnage requis' }, { status: 403 });
        }

        const [campagneRows] = await pool.execute<RowDataPacket[]>(
            'SELECT videoPath, isactif FROM t_campagne_com WHERE id = ?',
            [id]
        );

        if (campagneRows.length === 0 || campagneRows[0].isactif === 0) {
            return NextResponse.json({ error: 'Campagne non trouvée' }, { status: 404 });
        }

        const videoPath = resolveVideoPath(campagneRows[0].videoPath);

        let stat;
        try {
            stat = await fs.promises.stat(videoPath);
        } catch {
            return NextResponse.json({ error: 'Fichier vidéo introuvable' }, { status: 404 });
        }

        const ext = videoPath.slice(videoPath.lastIndexOf('.')).toLowerCase();
        const contentType = ALLOWED_VIDEO_TYPES[ext] || 'application/octet-stream';
        const range = parseRange(request.headers.get('range'), stat.size);

        if (range === 'invalid') {
            return new NextResponse(null, {
                status: 416,
                headers: { 'Content-Range': `bytes */${stat.size}` },
            });
        }

        if (!range) {
            const stream = Readable.toWeb(fs.createReadStream(videoPath)) as unknown as ReadableStream;
            return new NextResponse(stream, {
                status: 200,
                headers: {
                    'Content-Type': contentType,
                    'Content-Length': String(stat.size),
                    'Accept-Ranges': 'bytes',
                },
            });
        }

        const { start, end } = range;
        const chunkSize = end - start + 1;

        const stream = Readable.toWeb(fs.createReadStream(videoPath, { start, end })) as unknown as ReadableStream;

        return new NextResponse(stream, {
            status: 206,
            headers: {
                'Content-Range': `bytes ${start}-${end}/${stat.size}`,
                'Accept-Ranges': 'bytes',
                'Content-Length': String(chunkSize),
                'Content-Type': contentType,
            },
        });
    } catch (error) {
        console.error('Erreur lors de la diffusion de la vidéo:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}
