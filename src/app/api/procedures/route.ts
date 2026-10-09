import pool from '@/lib/db';
import { RowDataPacket } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';
import { PUBLIC_PROCEDURE_COLUMNS, mapProcedureRow } from '@/lib/procedureStorage';

// GET - Liste des procédures actives (espace public), filtrable par catégorie
export async function GET(request: NextRequest) {
    try {
        const categorieId = request.nextUrl.searchParams.get('categorieId');
        const params: number[] = [];

        let query = `
            SELECT ${PUBLIC_PROCEDURE_COLUMNS}
            FROM t_procedure p
            JOIN t_procedure_categorie c ON c.id = p.categorieId
            WHERE p.isactif = 1
        `;

        if (categorieId) {
            query += ' AND p.categorieId = ?';
            params.push(parseInt(categorieId, 10));
        }

        query += ' ORDER BY c.ordre, c.nom, p.reference';

        const [rows] = await pool.execute<RowDataPacket[]>(query, params);

        return NextResponse.json({ procedures: rows.map(mapProcedureRow) });
    } catch (error) {
        console.error('Erreur lors de la récupération des procédures:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}
