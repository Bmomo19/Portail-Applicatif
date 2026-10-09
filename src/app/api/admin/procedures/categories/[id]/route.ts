import pool from '@/lib/db';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';
import { mysqlErrorCode } from '@/lib/httpError';

// PUT - Renommer une catégorie
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const { name } = await request.json();
        const nom = typeof name === 'string' ? name.trim() : '';

        if (!nom) {
            return NextResponse.json({ error: 'Le nom est requis' }, { status: 400 });
        }

        const [result] = await pool.execute<ResultSetHeader>(
            'UPDATE t_procedure_categorie SET nom = ? WHERE id = ?',
            [nom, id]
        );

        if (result.affectedRows === 0) {
            return NextResponse.json({ error: 'Catégorie non trouvée' }, { status: 404 });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        if (mysqlErrorCode(error) === 'ER_DUP_ENTRY') {
            return NextResponse.json({ error: 'Cette catégorie existe déjà' }, { status: 400 });
        }
        console.error('Erreur lors de la mise à jour de la catégorie:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}

// DELETE - Supprimer une catégorie vide
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;

        const [countRows] = await pool.execute<RowDataPacket[]>(
            'SELECT COUNT(*) AS count FROM t_procedure WHERE categorieId = ?',
            [id]
        );

        if (Number(countRows[0].count) > 0) {
            return NextResponse.json(
                { error: 'Impossible de supprimer une catégorie contenant des procédures' },
                { status: 400 }
            );
        }

        const [result] = await pool.execute<ResultSetHeader>('DELETE FROM t_procedure_categorie WHERE id = ?', [id]);

        if (result.affectedRows === 0) {
            return NextResponse.json({ error: 'Catégorie non trouvée' }, { status: 404 });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Erreur lors de la suppression de la catégorie:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}
