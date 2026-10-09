import pool from '@/lib/db';
import { RowDataPacket } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';

// GET - Historique des versions archivées d'une procédure (admin)
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;

        const [procedureRows] = await pool.execute<RowDataPacket[]>(
            'SELECT id, reference, titre, version, userVersion, dateVersion FROM t_procedure WHERE id = ?',
            [id]
        );

        if (procedureRows.length === 0) {
            return NextResponse.json({ error: 'Procédure non trouvée' }, { status: 404 });
        }

        const [versions] = await pool.execute<RowDataPacket[]>(
            `SELECT id, version, userVersion, dateVersion, dateArchive
             FROM t_procedure_version
             WHERE procedureId = ?
             ORDER BY dateArchive DESC, id DESC`,
            [id]
        );

        return NextResponse.json({ procedure: procedureRows[0], versions });
    } catch (error) {
        console.error('Erreur lors de la récupération de l\'historique:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}
