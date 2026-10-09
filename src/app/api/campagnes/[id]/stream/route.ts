import pool from '@/lib/db';
import { RowDataPacket } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';
import { ALLOWED_VIDEO_TYPES, resolveVideoPath } from '@/lib/campagneStorage';
import { verifyViewToken } from '@/lib/viewToken';
import { streamFile } from '@/lib/fileStorage';
import { getExtension } from '@/utils/file';

// GET - Diffuse le fichier vidéo d'une campagne.
// Accès conditionné à un jeton signé et non expiré, obtenu via POST /api/campagnes/[id]/view
// (formulaire nom/prénom/email obligatoire avant visionnage).
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const token = request.nextUrl.searchParams.get('token');

        if (verifyViewToken(token, Number(id)) === null) {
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
        const contentType = ALLOWED_VIDEO_TYPES[getExtension(videoPath)] || 'application/octet-stream';

        return await streamFile(request, videoPath, contentType);
    } catch (error) {
        console.error('Erreur lors de la diffusion de la vidéo:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}
