import pool from '@/lib/db';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { NextRequest, NextResponse } from 'next/server';
import { removeVideo } from '@/lib/campagneStorage';
import { EMAIL_REGEX } from '@/utils/campagne';

// PUT - Met à jour une campagne : état (isactif, telechargementAutorise) et/ou contenu
// (titre, description). Une modification du contenu exige l'email de l'auteur (userModif).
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

        if (body.titre !== undefined || body.description !== undefined) {
            const titre = typeof body.titre === 'string' ? body.titre.trim() : '';
            const description = typeof body.description === 'string' ? body.description.trim() || null : null;
            const userModif = typeof body.userModif === 'string' ? body.userModif.trim() : '';

            if (!titre || !userModif) {
                return NextResponse.json({ error: 'Titre et email sont requis' }, { status: 400 });
            }

            if (!EMAIL_REGEX.test(userModif)) {
                return NextResponse.json({ error: 'Adresse email invalide' }, { status: 400 });
            }

            fields.push('titre = ?', 'description = ?', 'userModif = ?');
            values.push(titre, description, userModif);
        }

        if (fields.length === 0) {
            return NextResponse.json(
                { error: 'Aucune modification fournie (isactif, telechargementAutorise, titre/description)' },
                { status: 400 }
            );
        }

        const [result] = await pool.execute<ResultSetHeader>(
            `UPDATE t_campagne_com SET ${fields.join(', ')} WHERE id = ?`,
            [...values, id]
        );

        if (result.affectedRows === 0) {
            return NextResponse.json({ error: 'Campagne non trouvée' }, { status: 404 });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Erreur lors de la mise à jour de la campagne:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}

// DELETE - Suppression définitive : la campagne, ses visionnages (ON DELETE CASCADE) et le fichier vidéo
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;

        const [rows] = await pool.execute<RowDataPacket[]>(
            'SELECT videoPath FROM t_campagne_com WHERE id = ?',
            [id]
        );

        if (rows.length === 0) {
            return NextResponse.json({ error: 'Campagne non trouvée' }, { status: 404 });
        }

        await pool.execute('DELETE FROM t_campagne_com WHERE id = ?', [id]);

        // Après le DELETE : si la base échoue, le fichier est conservé
        await removeVideo(rows[0].videoPath);

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Erreur lors de la suppression de la campagne:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}
