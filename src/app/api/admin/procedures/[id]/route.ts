import pool from '@/lib/db';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';
import { mysqlErrorCode } from '@/lib/httpError';
import { removePdf } from '@/lib/procedureStorage';
import { REFERENCE_REGEX } from '@/utils/procedure';
import { EMAIL_REGEX } from '@/utils/validation';

const METADATA_FIELDS = ['reference', 'titre', 'description', 'categorieId'];

// PUT - Met à jour une procédure : état (isactif, telechargementAutorise) et/ou métadonnées
// (reference, titre, description, categorieId). Une modification des métadonnées exige userModif.
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const body = await request.json();

        const fields: string[] = [];
        const values: (string | number | null)[] = [];

        if (typeof body.isactif === 'boolean') {
            fields.push('isactif = ?');
            values.push(body.isactif ? 1 : 0);
        }

        if (typeof body.telechargementAutorise === 'boolean') {
            fields.push('telechargementAutorise = ?');
            values.push(body.telechargementAutorise ? 1 : 0);
        }

        if (METADATA_FIELDS.some((field) => body[field] !== undefined)) {
            const reference = typeof body.reference === 'string' ? body.reference.trim().toUpperCase() : '';
            const titre = typeof body.titre === 'string' ? body.titre.trim() : '';
            const description = typeof body.description === 'string' ? body.description.trim() || null : null;
            const categorieId = Number(body.categorieId);
            const userModif = typeof body.userModif === 'string' ? body.userModif.trim() : '';

            if (!reference || !titre || !userModif || !Number.isInteger(categorieId)) {
                return NextResponse.json({ error: 'Référence, titre, catégorie et email sont requis' }, { status: 400 });
            }
            if (!REFERENCE_REGEX.test(reference)) {
                return NextResponse.json({ error: 'Référence invalide (lettres, chiffres, « . », « - » et « _ »)' }, { status: 400 });
            }
            if (!EMAIL_REGEX.test(userModif)) {
                return NextResponse.json({ error: 'Adresse email invalide' }, { status: 400 });
            }

            fields.push('reference = ?', 'titre = ?', 'description = ?', 'categorieId = ?', 'userModif = ?');
            values.push(reference, titre, description, categorieId, userModif);
        }

        if (fields.length === 0) {
            return NextResponse.json(
                { error: 'Aucune modification fournie (isactif, telechargementAutorise, métadonnées)' },
                { status: 400 }
            );
        }

        try {
            const [result] = await pool.execute<ResultSetHeader>(
                `UPDATE t_procedure SET ${fields.join(', ')} WHERE id = ?`,
                [...values, id]
            );

            if (result.affectedRows === 0) {
                return NextResponse.json({ error: 'Procédure non trouvée' }, { status: 404 });
            }
        } catch (error) {
            const code = mysqlErrorCode(error);
            if (code === 'ER_DUP_ENTRY') return NextResponse.json({ error: 'Cette référence est déjà utilisée' }, { status: 409 });
            if (code === 'ER_NO_REFERENCED_ROW_2') return NextResponse.json({ error: 'Catégorie inconnue' }, { status: 400 });
            throw error;
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Erreur lors de la mise à jour de la procédure:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}

// DELETE - Suppression définitive : la procédure, ses versions archivées (ON DELETE CASCADE) et tous les PDF
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;

        const [rows] = await pool.execute<RowDataPacket[]>('SELECT pdfPath FROM t_procedure WHERE id = ?', [id]);

        if (rows.length === 0) {
            return NextResponse.json({ error: 'Procédure non trouvée' }, { status: 404 });
        }

        const [archived] = await pool.execute<RowDataPacket[]>(
            'SELECT pdfPath FROM t_procedure_version WHERE procedureId = ?',
            [id]
        );

        await pool.execute('DELETE FROM t_procedure WHERE id = ?', [id]);

        // Après le DELETE : si la base échoue, les fichiers sont conservés
        await Promise.all([rows[0], ...archived].map((row) => removePdf(row.pdfPath)));

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Erreur lors de la suppression de la procédure:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}
