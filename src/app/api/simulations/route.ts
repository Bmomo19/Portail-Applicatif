import pool from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { PRODUITS_EPARGNE, formulaireDepuisParametres, simulerEpargne, validerFormulaire } from '@/utils/simulateur';

// POST - Enregistre une simulation d'épargne validée, de façon anonyme, pour les statistiques.
// Rien n'est cru sur parole : la saisie est revalidée avec les règles de l'écran
// et les totaux sont recalculés ici.
export async function POST(request: NextRequest) {
    try {
        const body = await request.json().catch(() => null);
        const produit = PRODUITS_EPARGNE.find((p) => p.id === body?.produitId);
        const formulaire = formulaireDepuisParametres(body?.parametres);
        const validation = produit && formulaire ? validerFormulaire(formulaire, produit) : null;

        if (!produit || !formulaire || !validation?.ok) {
            return NextResponse.json({ error: 'Simulation invalide' }, { status: 400 });
        }

        const parametres = validation.parametres;
        const { totalVerse, totalInterets, capitalFinal } = simulerEpargne(parametres);

        await pool.execute(
            `INSERT INTO t_simulation_epargne
                (produitId, modeVersement, versementInitial, versementMensuel, tauxAnnuel, dureeMois,
                 modeInteret, totalVerse, totalInterets, capitalFinal, dateSimulation)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
            [
                produit.id, formulaire.modeVersement, parametres.versementInitial, parametres.versementMensuel,
                parametres.tauxAnnuel, parametres.dureeMois, parametres.modeInteret,
                totalVerse, totalInterets, capitalFinal,
            ]
        );

        return new NextResponse(null, { status: 201 });
    } catch (error) {
        console.error('Erreur lors de l\'enregistrement de la simulation:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}
