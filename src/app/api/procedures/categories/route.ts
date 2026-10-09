import pool from '@/lib/db';
import { RowDataPacket } from 'mysql2';
import { NextResponse } from 'next/server';

// GET - Catégories avec le nombre de procédures actives
export async function GET() {
    try {
        const [rows] = await pool.execute<RowDataPacket[]>(`
            SELECT c.id, c.nom AS name, COUNT(p.id) AS count
            FROM t_procedure_categorie c
            LEFT JOIN t_procedure p ON p.categorieId = c.id AND p.isactif = 1
            GROUP BY c.id
            ORDER BY c.ordre, c.nom
        `);

        return NextResponse.json({ categories: rows });
    } catch (error) {
        console.error('Erreur lors de la récupération des catégories de procédures:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}
