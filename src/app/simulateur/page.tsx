'use client';

import { useState } from 'react';
import { ErreursEpargne, FormulaireEpargne as Formulaire, Operation, ResultatEpargne } from '@/types/simulateur';
import { PRODUITS, simulerEpargne, validerFormulaire } from '@/utils/simulateur';
import { FormulaireEpargne } from '../component/simulateur/FormulaireEpargne';
import { GroupeChoix } from '../component/simulateur/GroupeChoix';
import { ResultatSimulation } from '../component/simulateur/ResultatSimulation';

const FORMULAIRE_VIDE: Formulaire = {
    modeVersement: 'unique',
    versementInitial: '',
    versementMensuel: '',
    tauxAnnuel: '',
    duree: '',
    uniteDuree: 'annees',
    modeInteret: 'simple',
};

export default function SimulateurPage() {
    const [operation, setOperation] = useState<Operation | null>(null);
    const [produitId, setProduitId] = useState<string | null>(null);
    const [formulaire, setFormulaire] = useState<Formulaire>(FORMULAIRE_VIDE);
    const [erreurs, setErreurs] = useState<ErreursEpargne>({});
    const [resultat, setResultat] = useState<ResultatEpargne | null>(null);

    const produits = PRODUITS.filter((p) => p.operation === operation);
    const produit = produits.find((p) => p.id === produitId);

    // Toute modification masque le résultat : il ne doit jamais contredire le formulaire affiché
    const modifier = (modification: Partial<Formulaire>) => {
        setFormulaire((precedent) => ({ ...precedent, ...modification }));
        setResultat(null);
        setErreurs((precedentes) => {
            const restantes = { ...precedentes };
            for (const champ of Object.keys(modification) as (keyof Formulaire)[]) delete restantes[champ];
            if (modification.uniteDuree) delete restantes.duree;
            return restantes;
        });
    };

    const valider = () => {
        const validation = validerFormulaire(formulaire);
        if (validation.ok) {
            setErreurs({});
            setResultat(simulerEpargne(validation.parametres));
            return;
        }
        setErreurs(validation.erreurs);
        setResultat(null);
        document.getElementById(Object.keys(validation.erreurs)[0])?.focus();
    };

    return (
        <div className="min-h-screen bg-linear-to-br from-blue-50 to-indigo-100">
            <div className="container mx-auto max-w-4xl px-4 py-8">
                <h1 className="text-4xl font-bold text-gray-800 mb-4">Simulateur d&apos;intérêt</h1>
                <p className="text-xl text-gray-600 mb-8">Estimez ce que rapporte une épargne, année par année</p>

                <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-4 sm:p-6 mb-8 space-y-6">
                    <GroupeChoix
                        nom="operation"
                        titre="Que souhaitez-vous simuler ?"
                        valeur={operation}
                        onChange={setOperation}
                        choix={[
                            { valeur: 'epargne', libelle: 'Épargne' },
                            { valeur: 'credit', libelle: 'Crédit', description: 'Bientôt disponible', desactive: true },
                        ]}
                    />

                    {operation && (
                        <GroupeChoix
                            nom="produit"
                            titre="Type d'épargne"
                            valeur={produitId}
                            onChange={setProduitId}
                            choix={produits.map((p) => ({ valeur: p.id, libelle: p.nom, description: p.description }))}
                        />
                    )}

                    {produit && (
                        <FormulaireEpargne formulaire={formulaire} erreurs={erreurs} onChange={modifier} onValider={valider} />
                    )}
                </div>

                {produit && resultat && <ResultatSimulation nomProduit={produit.nom} resultat={resultat} />}
            </div>
        </div>
    );
}
