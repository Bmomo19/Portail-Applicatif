import pool from '@/lib/db';
import { ResultSetHeader } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';
import { verifyViewToken } from '@/lib/viewToken';

// POST - Compte une vue : appelé par le lecteur au premier lancement de la vidéo
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const body = await request.json().catch(() => ({}));
        const videoId = Number(id);

        const viewId = verifyViewToken(body.token, videoId);
        if (viewId === null) {
            return NextResponse.json({ error: 'Jeton de visionnage invalide ou expiré' }, { status: 403 });
        }

        const [result] = await pool.execute<ResultSetHeader>(
            'UPDATE t_campagne_view SET nbVue = nbVue + 1, dateView = NOW() WHERE id = ? AND videoId = ?',
            [viewId, videoId]
        );

        if (result.affectedRows === 0) {
            return NextResponse.json({ error: 'Visionnage introuvable' }, { status: 404 });
        }

        return new NextResponse(null, { status: 204 });
    } catch (error) {
        console.error('Erreur lors du comptage de la vue:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}
