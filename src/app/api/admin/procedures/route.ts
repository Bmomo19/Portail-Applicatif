import pool from '@/lib/db';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';
import { HttpError } from '@/lib/httpError';
import { PDF_UPLOAD_OPTIONS, checkPdfUpload, mapProcedureRow, removePdf } from '@/lib/procedureStorage';
import { checkMultipartRequest, receiveFileUpload } from '@/lib/upload';
import { PDF_MAX_SIZE, VERSION_REGEX, formatReference } from '@/utils/procedure';
import { EMAIL_REGEX } from '@/utils/validation';

// GET - Liste de toutes les procédures, actives ou non (admin)
export async function GET() {
    try {
        const [rows] = await pool.execute<RowDataPacket[]>(`
            SELECT
                p.id, p.reference, p.titre, p.description, p.categorieId, c.nom AS categorieNom,
                p.version, p.isactif, p.telechargementAutorise, p.userVersion, p.dateVersion,
                p.userSaisie, p.dateSaisie, p.userModif, p.dateModif,
                (SELECT COUNT(*) FROM t_procedure_version v WHERE v.procedureId = p.id) AS nbVersionsArchivees
            FROM t_procedure p
            JOIN t_procedure_categorie c ON c.id = p.categorieId
            ORDER BY c.ordre, c.nom, p.reference
        `);

        return NextResponse.json({ procedures: rows.map(mapProcedureRow) });
    } catch (error) {
        console.error('Erreur lors de la récupération des procédures:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}

// POST - Ajouter une procédure (multipart : métadonnées + fichier PDF).
// La référence est attribuée automatiquement : PROC-<direction>-<numéro>.
export async function POST(request: NextRequest) {
    let fileName: string | null = null;

    try {
        const invalid = checkMultipartRequest(request, PDF_MAX_SIZE, 'Le PDF');
        if (invalid) return invalid;

        const upload = await receiveFileUpload(request, PDF_UPLOAD_OPTIONS);
        fileName = upload.fileName;

        const titre = upload.fields.titre?.trim();
        const description = upload.fields.description?.trim() || null;
        const categorieId = parseInt(upload.fields.categorieId ?? '', 10);
        const version = upload.fields.version?.trim() || '1.0';
        const userSaisie = upload.fields.userSaisie?.trim();
        const telechargementAutorise = upload.fields.telechargementAutorise === '0' ? 0 : 1;

        if (!titre || !userSaisie || Number.isNaN(categorieId)) {
            throw new HttpError(400, 'Titre, direction et email sont requis');
        }
        if (!VERSION_REGEX.test(version)) throw new HttpError(400, 'Numéro de version invalide (ex. 1.0)');
        if (!EMAIL_REGEX.test(userSaisie)) throw new HttpError(400, 'Adresse email invalide');

        const pdfError = await checkPdfUpload(upload);
        if (pdfError) throw new HttpError(pdfError.status, pdfError.error);

        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            // Verrou sur la direction : les créations simultanées dans une même direction
            // sont sérialisées, deux procédures ne peuvent pas recevoir le même numéro.
            const [directions] = await connection.execute<RowDataPacket[]>(
                'SELECT nom FROM t_procedure_categorie WHERE id = ? FOR UPDATE',
                [categorieId]
            );
            if (directions.length === 0) throw new HttpError(400, 'Direction inconnue');

            // Numéro suivant du compteur ; une référence saisie à la main avant l'automatisation
            // peut déjà occuper un numéro : on passe alors au suivant.
            let reference = '';
            for (let attempt = 0; attempt < 1000; attempt++) {
                const [counter] = await connection.execute<ResultSetHeader>(
                    'UPDATE t_procedure_categorie SET dernierNumero = LAST_INSERT_ID(dernierNumero + 1) WHERE id = ?',
                    [categorieId]
                );
                const candidate = formatReference(directions[0].nom, counter.insertId);
                const [taken] = await connection.execute<RowDataPacket[]>(
                    'SELECT id FROM t_procedure WHERE reference = ?',
                    [candidate]
                );
                if (taken.length === 0) {
                    reference = candidate;
                    break;
                }
            }
            if (!reference) throw new Error("Impossible d'attribuer une référence libre");

            const [result] = await connection.execute<ResultSetHeader>(
                `INSERT INTO t_procedure
                    (reference, titre, description, categorieId, version, pdfPath, telechargementAutorise,
                     userVersion, dateVersion, userSaisie, dateSaisie)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW())`,
                [reference, titre, description, categorieId, version, fileName,
                    telechargementAutorise, userSaisie, userSaisie]
            );

            await connection.commit();
            return NextResponse.json({ id: result.insertId, reference }, { status: 201 });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    } catch (error) {
        // Le fichier n'est référencé nulle part si la création échoue
        if (fileName) await removePdf(fileName);

        if (error instanceof HttpError) {
            return NextResponse.json({ error: error.message }, { status: error.status });
        }
        console.error('Erreur lors de la création de la procédure:', error);
        return NextResponse.json({ error: 'Erreur lors de la création de la procédure' }, { status: 500 });
    }
}
