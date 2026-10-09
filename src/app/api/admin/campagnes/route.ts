import fs from 'fs';
import { randomUUID } from 'crypto';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { ReadableStream as NodeReadableStream } from 'stream/web';
import busboy from 'busboy';
import pool from '@/lib/db';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';
import { MAX_VIDEO_SIZE, VIDEO_DIR, removeVideo, resolveVideoPath } from '@/lib/campagneStorage';
import { EMAIL_REGEX, UPLOAD_VIDEO_EXTENSIONS, getExtension } from '@/utils/campagne';

const MAX_SIZE_LABEL = `${MAX_VIDEO_SIZE / (1024 * 1024)} Mo`;

interface ReceivedUpload {
    fields: Record<string, string>;
    originalName: string | null; // nom du fichier envoyé par le client
    fileName: string | null;     // nom du fichier écrit dans VIDEO_DIR (null si format refusé)
    tooLarge: boolean;
}

// Lit le corps multipart au fil de l'eau : la vidéo est écrite directement sur disque
// au lieu d'être chargée en mémoire (request.formData() bufferise tout le fichier).
async function receiveUpload(request: NextRequest): Promise<ReceivedUpload> {
    const upload: ReceivedUpload = { fields: {}, originalName: null, fileName: null, tooLarge: false };
    let fileWrite: Promise<void> = Promise.resolve();

    try {
        await new Promise<void>((resolve, reject) => {
            const parser = busboy({
                headers: Object.fromEntries(request.headers),
                limits: { fileSize: MAX_VIDEO_SIZE, files: 1, fields: 10, fieldSize: 64 * 1024 },
            });

            parser.on('field', (name, value) => {
                upload.fields[name] = value;
            });

            parser.on('file', (name, file, info) => {
                if (name !== 'video' || upload.originalName !== null) {
                    file.resume();
                    return;
                }

                upload.originalName = info.filename;
                const ext = getExtension(info.filename);
                if (!UPLOAD_VIDEO_EXTENSIONS.includes(ext)) {
                    file.resume();
                    return;
                }

                upload.fileName = `${Date.now()}-${randomUUID()}${ext}`;
                file.on('limit', () => {
                    upload.tooLarge = true;
                });
                fileWrite = pipeline(file, fs.createWriteStream(resolveVideoPath(upload.fileName)));
                // L'erreur éventuelle est relevée par le `await fileWrite` plus bas
                fileWrite.catch(() => {});
            });

            parser.on('close', resolve);
            parser.on('error', reject);

            const body = Readable.fromWeb(request.body as NodeReadableStream);
            body.on('error', reject); // client qui interrompt l'envoi
            body.pipe(parser);
        });

        await fileWrite;
        return upload;
    } catch (error) {
        await fileWrite.catch(() => {});
        if (upload.fileName) await removeVideo(upload.fileName);
        throw error;
    }
}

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
        if (!request.headers.get('content-type')?.startsWith('multipart/form-data') || !request.body) {
            return NextResponse.json({ error: 'Formulaire multipart attendu' }, { status: 400 });
        }

        // Refus immédiat d'un envoi manifestement trop gros (marge pour les champs texte)
        const contentLength = Number(request.headers.get('content-length') || 0);
        if (contentLength > MAX_VIDEO_SIZE + 1024 * 1024) {
            return NextResponse.json(
                { error: `La vidéo dépasse la taille maximale autorisée (${MAX_SIZE_LABEL})` },
                { status: 413 }
            );
        }

        await fs.promises.mkdir(VIDEO_DIR, { recursive: true });

        const upload = await receiveUpload(request);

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
