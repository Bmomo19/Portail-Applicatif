import pool from '@/lib/db';
import { RowDataPacket } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';
import { mysqlErrorCode } from '@/lib/httpError';

// GET - Catégories avec le nombre total de procédures, actives ou non (admin)
export async function GET() {
    try {
        const [rows] = await pool.execute<RowDataPacket[]>(`
            SELECT c.id, c.nom AS name, COUNT(p.id) AS count
            FROM t_procedure_categorie c
            LEFT JOIN t_procedure p ON p.categorieId = c.id
            GROUP BY c.id
            ORDER BY c.ordre, c.nom
        `);

        return NextResponse.json({ categories: rows });
    } catch (error) {
        console.error('Erreur lors de la récupération des catégories de procédures:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}

// POST - Ajouter une catégorie ({ name }, format attendu par AdminCategoriesComponent)
export async function POST(request: NextRequest) {
    try {
        const { name } = await request.json();
        const nom = typeof name === 'string' ? name.trim() : '';

        if (!nom) {
            return NextResponse.json({ error: 'Le nom est requis' }, { status: 400 });
        }

        await pool.execute('INSERT INTO t_procedure_categorie (nom) VALUES (?)', [nom]);

        return NextResponse.json({ success: true }, { status: 201 });
    } catch (error) {
        if (mysqlErrorCode(error) === 'ER_DUP_ENTRY') {
            return NextResponse.json({ error: 'Cette catégorie existe déjà' }, { status: 400 });
        }
        console.error('Erreur lors de la création de la catégorie:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}
