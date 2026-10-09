import pool from '@/lib/db';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';
import { MAX_VIDEO_SIZE, VIDEO_DIR, removeVideo } from '@/lib/campagneStorage';
import { checkMultipartRequest, formatSize, receiveFileUpload } from '@/lib/upload';
import { EMAIL_REGEX, UPLOAD_VIDEO_EXTENSIONS } from '@/utils/campagne';

const MAX_SIZE_LABEL = formatSize(MAX_VIDEO_SIZE);

// GET - Liste de toutes les campagnes, actives ou non (admin)
export async function GET() {
    try {
        const query = `
            SELECT
                c.id,
                c.titre,
                c.description,
                c.isactif,
                c.telechargementAutorise,
                c.userSaisie,
                c.dateSaisie,
                c.userModif,
                c.dateModif,
                CAST(COALESCE(SUM(v.nbVue), 0) AS UNSIGNED) as viewCount
            FROM t_campagne_com c
            LEFT JOIN t_campagne_view v ON v.videoId = c.id
            GROUP BY c.id
            ORDER BY c.dateSaisie DESC
        `;

        const [rows] = await pool.execute<RowDataPacket[]>(query);

        // MySQL renvoie les TINYINT comme des nombres (0/1) : on les convertit
        // en booléens JS pour correspondre au type Campagne.
        const campagnes = rows.map((row) => ({
            ...row,
            isactif: Boolean(row.isactif),
            telechargementAutorise: Boolean(row.telechargementAutorise),
        }));

        return NextResponse.json({ campagnes });
    } catch (error) {
        console.error('Erreur lors de la récupération des campagnes:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}

// POST - Ajouter une campagne (admin, sans authentification : l'email est saisi manuellement)
export async function POST(request: NextRequest) {
    try {
        const invalid = checkMultipartRequest(request, MAX_VIDEO_SIZE, 'La vidéo');
        if (invalid) return invalid;

        const upload = await receiveFileUpload(request, {
            fieldName: 'video',
            extensions: UPLOAD_VIDEO_EXTENSIONS,
            maxSize: MAX_VIDEO_SIZE,
            dir: VIDEO_DIR,
        });

        // Toute réponse d'erreur à partir d'ici doit supprimer le fichier déjà écrit
        const reject = async (error: string, status: number) => {
            if (upload.fileName) await removeVideo(upload.fileName);
            return NextResponse.json({ error }, { status });
        };

        const titre = upload.fields.titre?.trim();
        const description = upload.fields.description?.trim() || null;
        const userSaisie = upload.fields.userSaisie?.trim();

        if (upload.tooLarge) {
            return reject(`La vidéo dépasse la taille maximale autorisée (${MAX_SIZE_LABEL})`, 413);
        }

        if (!titre || !userSaisie || !upload.originalName) {
            return reject('Titre, email et vidéo sont requis', 400);
        }

        if (!EMAIL_REGEX.test(userSaisie)) {
            return reject('Adresse email invalide', 400);
        }

        if (!upload.fileName) {
            return reject(`Format vidéo non supporté. Formats acceptés : ${UPLOAD_VIDEO_EXTENSIONS.join(', ')}`, 400);
        }

        const query = `
            INSERT INTO t_campagne_com (titre, description, videoPath, userSaisie, dateSaisie)
            VALUES (?, ?, ?, ?, NOW())
        `;

        let result: ResultSetHeader;
        try {
            [result] = await pool.execute<ResultSetHeader>(query, [titre, description, upload.fileName, userSaisie]);
        } catch (error) {
            // Évite de laisser un fichier orphelin dans VIDEO_DIR
            await removeVideo(upload.fileName);
            throw error;
        }

        return NextResponse.json({ id: result.insertId }, { status: 201 });
    } catch (error) {
        console.error('Erreur lors de la création de la campagne:', error);
        return NextResponse.json({ error: 'Erreur lors de la création de la campagne' }, { status: 500 });
    }
}
