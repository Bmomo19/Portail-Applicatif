import pool from '@/lib/db';
import { RowDataPacket } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';
import { HttpError } from '@/lib/httpError';
import { PDF_UPLOAD_OPTIONS, checkPdfUpload, removePdf } from '@/lib/procedureStorage';
import { checkMultipartRequest, receiveFileUpload } from '@/lib/upload';
import { PDF_MAX_SIZE, VERSION_REGEX } from '@/utils/procedure';
import { EMAIL_REGEX } from '@/utils/validation';

// POST - Publie une nouvelle version du PDF : la version en vigueur est archivée
// dans t_procedure_version, puis remplacée (transaction).
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    let newFile: string | null = null;

    try {
        const { id } = await params;

        const invalid = checkMultipartRequest(request, PDF_MAX_SIZE, 'Le PDF');
        if (invalid) return invalid;

        const upload = await receiveFileUpload(request, PDF_UPLOAD_OPTIONS);
        newFile = upload.fileName;

        const version = upload.fields.version?.trim();
        const userModif = upload.fields.userModif?.trim();

        if (!version || !userModif) throw new HttpError(400, 'Version et email sont requis');
        if (!VERSION_REGEX.test(version)) throw new HttpError(400, 'Numéro de version invalide (ex. 1.1)');
        if (!EMAIL_REGEX.test(userModif)) throw new HttpError(400, 'Adresse email invalide');

        const pdfError = await checkPdfUpload(upload);
        if (pdfError) throw new HttpError(pdfError.status, pdfError.error);

        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            const [rows] = await connection.execute<RowDataPacket[]>(
                'SELECT version, pdfPath, userVersion, dateVersion FROM t_procedure WHERE id = ? FOR UPDATE',
                [id]
            );
            if (rows.length === 0) throw new HttpError(404, 'Procédure non trouvée');

            const current = rows[0];
            if (current.version === version) {
                throw new HttpError(400, `La version ${version} est déjà la version en vigueur`);
            }

            const [existing] = await connection.execute<RowDataPacket[]>(
                'SELECT id FROM t_procedure_version WHERE procedureId = ? AND version = ?',
                [id, version]
            );
            if (existing.length > 0) throw new HttpError(400, `La version ${version} existe déjà dans l'historique`);

            await connection.execute(
                `INSERT INTO t_procedure_version (procedureId, version, pdfPath, userVersion, dateVersion, dateArchive)
                 VALUES (?, ?, ?, ?, ?, NOW())`,
                [id, current.version, current.pdfPath, current.userVersion, current.dateVersion]
            );

            await connection.execute(
                `UPDATE t_procedure
                 SET version = ?, pdfPath = ?, userVersion = ?, dateVersion = NOW(), userModif = ?
                 WHERE id = ?`,
                [version, newFile, userModif, userModif, id]
            );

            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

        return NextResponse.json({ success: true, version }, { status: 201 });
    } catch (error) {
        // Le nouveau fichier n'est référencé nulle part si la publication échoue
        if (newFile) await removePdf(newFile);

        if (error instanceof HttpError) {
            return NextResponse.json({ error: error.message }, { status: error.status });
        }
        console.error('Erreur lors de la publication d\'une nouvelle version:', error);
        return NextResponse.json({ error: 'Erreur lors de la publication de la nouvelle version' }, { status: 500 });
    }
}
