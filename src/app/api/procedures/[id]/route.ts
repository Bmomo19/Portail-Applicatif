import pool from '@/lib/db';
import { RowDataPacket } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';
import { PUBLIC_PROCEDURE_COLUMNS, mapProcedureRow } from '@/lib/procedureStorage';

// GET - Détail d'une procédure active
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;

        const [rows] = await pool.execute<RowDataPacket[]>(
            `SELECT ${PUBLIC_PROCEDURE_COLUMNS}
             FROM t_procedure p
             JOIN t_procedure_categorie c ON c.id = p.categorieId
             WHERE p.id = ? AND p.isactif = 1`,
            [id]
        );

        if (rows.length === 0) {
            return NextResponse.json({ error: 'Procédure non trouvée' }, { status: 404 });
        }

        return NextResponse.json({ procedure: mapProcedureRow(rows[0]) });
    } catch (error) {
        console.error('Erreur:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}
