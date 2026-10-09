import pool from '@/lib/db';
import { RowDataPacket } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';
import { streamFile } from '@/lib/fileStorage';
import { pdfDownloadName, resolvePdfPath } from '@/lib/procedureStorage';

// GET - PDF en vigueur ou d'une version archivée (?versionId=), même si la procédure est inactive (admin)
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const versionId = request.nextUrl.searchParams.get('versionId');

        const [rows] = versionId
            ? await pool.execute<RowDataPacket[]>(
                `SELECT p.reference, v.version, v.pdfPath
                 FROM t_procedure_version v
                 JOIN t_procedure p ON p.id = v.procedureId
                 WHERE v.id = ? AND v.procedureId = ?`,
                [versionId, id]
            )
            : await pool.execute<RowDataPacket[]>(
                'SELECT reference, version, pdfPath FROM t_procedure WHERE id = ?',
                [id]
            );

        if (rows.length === 0) {
            return NextResponse.json({ error: 'Procédure ou version non trouvée' }, { status: 404 });
        }

        const { reference, version, pdfPath } = rows[0];

        return await streamFile(request, resolvePdfPath(pdfPath), 'application/pdf', {
            'Content-Disposition': `inline; filename="${pdfDownloadName(reference, version)}"`,
            'Cache-Control': 'no-cache',
        });
    } catch (error) {
        console.error('Erreur lors de l\'envoi du PDF:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}
