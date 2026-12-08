import React from 'react';
import { Calculator } from 'lucide-react';
import { ErreursEpargne, FormulaireEpargne as Formulaire, UniteDuree } from '@/types/simulateur';
import { TAUX_PROPOSES } from '@/utils/simulateur';
import { GroupeChoix } from './GroupeChoix';

interface FormulaireEpargneProps {
    formulaire: Formulaire;
    erreurs: ErreursEpargne;
    onChange: (modification: Partial<Formulaire>) => void;
    onValider: () => void;
}

type ChampTexte = 'versementInitial' | 'versementMensuel' | 'duree';

export function FormulaireEpargne({ formulaire, erreurs, onChange, onValider }: FormulaireEpargneProps) {
    const renderChamp = (
        champ: ChampTexte, libelle: string, exemple: string, complement?: React.ReactNode
    ) => {
        const erreur = erreurs[champ];
        return (
            <div>
                <label htmlFor={champ} className="block text-sm font-medium text-gray-700 mb-2">{libelle}</label>
                <div className="flex gap-2">
                    <input
                        type="text"
                        id={champ}
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder={exemple}
                        value={formulaire[champ]}
                        onChange={(e) => onChange({ [champ]: e.target.value })}
                        aria-invalid={!!erreur}
                        aria-describedby={erreur ? `${champ}-erreur` : undefined}
                        className={`w-full min-w-0 px-4 py-2 text-black border rounded-lg outline-none focus:ring-2 focus:ring-blue-500 ${erreur ? 'border-red-500' : 'border-gray-300'}`}
                    />
                    {complement}
                </div>
                {erreur && <p id={`${champ}-erreur`} className="mt-1 text-sm text-red-600">{erreur}</p>}
            </div>
        );
    };

    return (
        <form noValidate className="space-y-6" onSubmit={(e) => { e.preventDefault(); onValider(); }}>
            <GroupeChoix
                nom="modeVersement"
                titre="Mode de versement"
                valeur={formulaire.modeVersement}
                onChange={(modeVersement) => onChange({ modeVersement })}
                choix={[
                    { valeur: 'unique', libelle: 'En une fois' },
                    { valeur: 'mensuel', libelle: 'Mensuel' },
                    { valeur: 'mixte', libelle: 'Dépôt initial + mensuel' },
                ]}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {formulaire.modeVersement !== 'mensuel' && renderChamp(
                    'versementInitial',
                    formulaire.modeVersement === 'unique' ? 'Montant versé (FCFA)' : 'Dépôt initial (FCFA)',
                    'Ex : 1 000 000'
                )}
                {formulaire.modeVersement !== 'unique' && renderChamp(
                    'versementMensuel', 'Versement mensuel (FCFA)', 'Ex : 50 000'
                )}
                <div>
                    <label htmlFor="tauxAnnuel" className="block text-sm font-medium text-gray-700 mb-2">Taux d&apos;intérêt annuel</label>
                    <select
                        id="tauxAnnuel"
                        value={formulaire.tauxAnnuel}
                        onChange={(e) => onChange({ tauxAnnuel: e.target.value })}
                        aria-invalid={!!erreurs.tauxAnnuel}
                        aria-describedby={erreurs.tauxAnnuel ? 'tauxAnnuel-erreur' : undefined}
                        className={`w-full px-3 py-2 text-black bg-white border rounded-lg outline-none focus:ring-2 focus:ring-blue-500 ${erreurs.tauxAnnuel ? 'border-red-500' : 'border-gray-300'}`}
                    >
                        <option value="">Sélectionner un taux</option>
                        {TAUX_PROPOSES.map((taux) => (
                            <option key={taux} value={taux}>{taux.toLocaleString('fr-FR')}</option>
                        ))}
                    </select>
                    {erreurs.tauxAnnuel && <p id="tauxAnnuel-erreur" className="mt-1 text-sm text-red-600">{erreurs.tauxAnnuel}</p>}
                </div>
                {renderChamp('duree', "Durée de l'épargne", 'Ex : 3', (
                    <select
                        aria-label="Unité de la durée"
                        value={formulaire.uniteDuree}
                        onChange={(e) => onChange({ uniteDuree: e.target.value as UniteDuree })}
                        className="px-3 py-2 text-black bg-white border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        <option value="annees">années</option>
                        <option value="mois">mois</option>
                    </select>
                ))}
            </div>

            <GroupeChoix
                nom="modeInteret"
                titre="Mode d'intérêt"
                valeur={formulaire.modeInteret}
                onChange={(modeInteret) => onChange({ modeInteret })}
                choix={[
                    { valeur: 'simple', libelle: 'Simple', description: 'Calculé uniquement sur les sommes versées' },
                    { valeur: 'compose', libelle: 'Composé', description: 'Les intérêts rejoignent le capital chaque année' },
                ]}
            />

            <button
                type="submit"
                className="w-full sm:w-auto px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
                <Calculator size={20} />
                Valider
            </button>
        </form>
    );
}
