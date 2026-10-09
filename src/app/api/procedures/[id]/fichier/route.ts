import pool from '@/lib/db';
import { RowDataPacket } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';
import { streamFile } from '@/lib/fileStorage';
import { pdfDownloadName, resolvePdfPath } from '@/lib/procedureStorage';

// GET - PDF en vigueur d'une procédure active.
// Affiché dans la page par défaut ; ?download=1 le propose en pièce jointe si l'admin l'autorise
// (la visionneuse du navigateur permet de toute façon d'enregistrer : le blocage reste dissuasif).
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const download = request.nextUrl.searchParams.get('download') === '1';

        const [rows] = await pool.execute<RowDataPacket[]>(
            'SELECT reference, version, pdfPath, telechargementAutorise FROM t_procedure WHERE id = ? AND isactif = 1',
            [id]
        );

        if (rows.length === 0) {
            return NextResponse.json({ error: 'Procédure non trouvée' }, { status: 404 });
        }

        const procedure = rows[0];

        if (download && !procedure.telechargementAutorise) {
            return NextResponse.json({ error: 'Le téléchargement de cette procédure n\'est pas autorisé' }, { status: 403 });
        }

        const fileName = pdfDownloadName(procedure.reference, procedure.version);

        return await streamFile(request, resolvePdfPath(procedure.pdfPath), 'application/pdf', {
            'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${fileName}"`,
            // L'URL ne change pas quand une nouvelle version est publiée : pas de cache périmé
            'Cache-Control': 'no-cache',
        });
    } catch (error) {
        console.error('Erreur lors de l\'envoi du PDF:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}
