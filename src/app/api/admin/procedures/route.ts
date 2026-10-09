import pool from '@/lib/db';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';
import { mysqlErrorCode } from '@/lib/httpError';
import { PDF_UPLOAD_OPTIONS, checkPdfUpload, mapProcedureRow, removePdf } from '@/lib/procedureStorage';
import { checkMultipartRequest, receiveFileUpload } from '@/lib/upload';
import { PDF_MAX_SIZE, REFERENCE_REGEX, VERSION_REGEX } from '@/utils/procedure';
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

// POST - Ajouter une procédure (multipart : métadonnées + fichier PDF)
export async function POST(request: NextRequest) {
    try {
        const invalid = checkMultipartRequest(request, PDF_MAX_SIZE, 'Le PDF');
        if (invalid) return invalid;

        const upload = await receiveFileUpload(request, PDF_UPLOAD_OPTIONS);

        // Toute réponse d'erreur à partir d'ici doit supprimer le fichier déjà écrit
        const reject = async (error: string, status: number) => {
            if (upload.fileName) await removePdf(upload.fileName);
            return NextResponse.json({ error }, { status });
        };

        const reference = upload.fields.reference?.trim().toUpperCase();
        const titre = upload.fields.titre?.trim();
        const description = upload.fields.description?.trim() || null;
        const categorieId = parseInt(upload.fields.categorieId ?? '', 10);
        const version = upload.fields.version?.trim() || '1.0';
        const userSaisie = upload.fields.userSaisie?.trim();
        const telechargementAutorise = upload.fields.telechargementAutorise === '0' ? 0 : 1;

        if (!reference || !titre || !userSaisie || Number.isNaN(categorieId)) {
            return reject('Référence, titre, catégorie et email sont requis', 400);
        }
        if (!REFERENCE_REGEX.test(reference)) {
            return reject('Référence invalide (lettres, chiffres, « . », « - » et « _ », 50 caractères maximum)', 400);
        }
        if (!VERSION_REGEX.test(version)) {
            return reject('Numéro de version invalide (ex. 1.0)', 400);
        }
        if (!EMAIL_REGEX.test(userSaisie)) {
            return reject('Adresse email invalide', 400);
        }

        const pdfError = await checkPdfUpload(upload);
        if (pdfError) return reject(pdfError.error, pdfError.status);

        try {
            const [result] = await pool.execute<ResultSetHeader>(
                `INSERT INTO t_procedure
                    (reference, titre, description, categorieId, version, pdfPath, telechargementAutorise,
                     userVersion, dateVersion, userSaisie, dateSaisie)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW())`,
                [reference, titre, description, categorieId, version, upload.fileName,
                    telechargementAutorise, userSaisie, userSaisie]
            );
            return NextResponse.json({ id: result.insertId }, { status: 201 });
        } catch (error) {
            const code = mysqlErrorCode(error);
            if (code === 'ER_DUP_ENTRY') return reject(`La référence ${reference} est déjà utilisée`, 409);
            if (code === 'ER_NO_REFERENCED_ROW_2') return reject('Catégorie inconnue', 400);
            await removePdf(upload.fileName as string);
            throw error;
        }
    } catch (error) {
        console.error('Erreur lors de la création de la procédure:', error);
        return NextResponse.json({ error: 'Erreur lors de la création de la procédure' }, { status: 500 });
    }
}
