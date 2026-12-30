'use client';

import { useState } from 'react';
import { ErreursEpargne, FormulaireEpargne as Formulaire, Operation, ParametresEpargne, ResultatEpargne } from '@/types/simulateur';
import { PRODUITS_EPARGNE, adapterFormulaire, simulerEpargne, validerFormulaire } from '@/utils/simulateur';
import { FormulaireEpargne } from '../component/simulateur/FormulaireEpargne';
import { GroupeChoix } from '../component/simulateur/GroupeChoix';
import { ResultatSimulation } from '../component/simulateur/ResultatSimulation';
import { SelecteurProduit } from '../component/simulateur/SelecteurProduit';

const FORMULAIRE_VIDE: Formulaire = {
    modeVersement: 'unique',
    versementInitial: '',
    versementMensuel: '',
    tauxAnnuel: '',
    duree: '',
    uniteDuree: 'annees',
    modeInteret: 'simple',
};

// Enregistrement anonyme pour les statistiques. Il n'est pas attendu : en cas d'échec,
// le résultat reste affiché et l'utilisateur ne voit rien.
function enregistrerSimulation(produitId: string, parametres: ParametresEpargne) {
    fetch('/api/simulations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ produitId, parametres }),
        keepalive: true,
    })
        .then((reponse) => {
            if (!reponse.ok) console.warn(`Simulation non enregistrée (HTTP ${reponse.status})`);
        })
        .catch((erreur) => console.warn('Simulation non enregistrée :', erreur));
}

export default function SimulateurPage() {
    const [operation, setOperation] = useState<Operation>('epargne');
    const [produitId, setProduitId] = useState<string | null>(null);
    const [formulaire, setFormulaire] = useState<Formulaire>(FORMULAIRE_VIDE);
    const [erreurs, setErreurs] = useState<ErreursEpargne>({});
    const [resultat, setResultat] = useState<ResultatEpargne | null>(null);
    const [dateSimulation, setDateSimulation] = useState(() => new Date());

    const produit = PRODUITS_EPARGNE.find((p) => p.id === produitId);

    const choisirProduit = (id: string) => {
        const nouveau = PRODUITS_EPARGNE.find((p) => p.id === id);
        if (!nouveau) return;
        setProduitId(id);
        setFormulaire((precedent) => adapterFormulaire(precedent, nouveau));
        setErreurs({});
        setResultat(null);
    };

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
        if (!produit) return;
        const validation = validerFormulaire(formulaire, produit);
        if (validation.ok) {
            setErreurs({});
            setResultat(simulerEpargne(validation.parametres));
            setDateSimulation(new Date());
            enregistrerSimulation(produit.id, validation.parametres);
            return;
        }
        setErreurs(validation.erreurs);
        setResultat(null);
        document.getElementById(Object.keys(validation.erreurs)[0])?.focus();
    };

    return (
        <div className="min-h-screen bg-linear-to-br from-blue-50 to-indigo-100 print:min-h-0 print:bg-none print:bg-white">
            <div className="container mx-auto max-w-6xl px-4 py-8 print:max-w-none print:p-0">
                <h1 className="text-4xl font-bold text-gray-800 mb-6 print:hidden">Simulateur d&apos;intérêt</h1>

                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-6 items-start print:block">
                    <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-4 sm:p-6 space-y-5 print:hidden">
                        <GroupeChoix
                            nom="operation"
                            titre="Que souhaitez-vous simuler ?"
                            onglets
                            valeur={operation}
                            onChange={setOperation}
                            choix={[
                                { valeur: 'epargne', libelle: 'Épargne' },
                                { valeur: 'credit', libelle: 'Crédit', desactive: true },
                            ]}
                        />

                        <SelecteurProduit
                            libelle="Type d'épargne"
                            produits={PRODUITS_EPARGNE}
                            produit={produit}
                            onChange={choisirProduit}
                        />

                        {produit && (
                            <FormulaireEpargne
                                produit={produit}
                                formulaire={formulaire}
                                erreurs={erreurs}
                                onChange={modifier}
                                onValider={valider}
                            />
                        )}
                    </div>

                    {produit && resultat ? (
                        <ResultatSimulation nomProduit={produit.nom} resultat={resultat} dateSimulation={dateSimulation} />
                    ) : (
                        <p className="hidden lg:block print:hidden bg-white rounded-xl shadow-lg border border-gray-200 px-6 py-16 text-center text-gray-600">
                            {produit
                                ? 'Remplissez le formulaire, puis cliquez sur Valider pour voir le résultat.'
                                : "Choisissez un type d'épargne pour commencer."}
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}
