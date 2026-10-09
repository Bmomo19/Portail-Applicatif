import pool from '@/lib/db';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';
import { createViewToken } from '@/lib/viewToken';
import { EMAIL_REGEX } from '@/utils/campagne';

// POST - Enregistre l'identité du visiteur et lui remet un jeton de visionnage signé
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const body = await request.json();
        const nomPrenom = (body.nomPrenom as string | undefined)?.trim();
        const email = (body.email as string | undefined)?.trim();

        if (!nomPrenom || !email) {
            return NextResponse.json({ error: 'Nom, prénom et email sont requis' }, { status: 400 });
        }

        if (!EMAIL_REGEX.test(email)) {
            return NextResponse.json({ error: 'Adresse email invalide' }, { status: 400 });
        }

        const [campagneRows] = await pool.execute<RowDataPacket[]>(
            'SELECT id, isactif FROM t_campagne_com WHERE id = ?',
            [id]
        );

        if (campagneRows.length === 0 || campagneRows[0].isactif === 0) {
            return NextResponse.json({ error: 'Campagne non trouvée' }, { status: 404 });
        }

        const videoId: number = campagneRows[0].id;

        // Une seule ligne par (vidéo, email), garantie par uq_campagne_view_video_email.
        // La vue n'est pas comptée ici mais au lancement de la lecture (POST /view/play).
        // LAST_INSERT_ID(id) fait renvoyer l'id de la ligne existante en cas de doublon.
        const [result] = await pool.execute<ResultSetHeader>(
            `INSERT INTO t_campagne_view (videoId, nomPrenom, email, nbVue, dateView)
             VALUES (?, ?, ?, 0, NOW())
             ON DUPLICATE KEY UPDATE nomPrenom = VALUES(nomPrenom), id = LAST_INSERT_ID(id)`,
            [videoId, nomPrenom, email.toLowerCase()]
        );

        return NextResponse.json({ token: createViewToken(result.insertId, videoId) }, { status: 201 });
    } catch (error) {
        console.error('Erreur lors de l\'enregistrement de la vue:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}
