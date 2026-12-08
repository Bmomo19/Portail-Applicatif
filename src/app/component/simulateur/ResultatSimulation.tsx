import React, { useEffect, useRef } from 'react';
import { ParametresEpargne, ResultatEpargne } from '@/types/simulateur';
import { formatDuree, formatFcfa } from '@/utils/simulateur';

function expliquer({ modeInteret, dureeMois }: ParametresEpargne): string {
    const explication = modeInteret === 'simple'
        ? 'Intérêt simple : les intérêts sont calculés uniquement sur les sommes versées.'
        : "Intérêt composé : à la fin de chaque année, les intérêts s'ajoutent au capital et produisent à leur tour des intérêts.";
    return dureeMois <= 12
        ? `${explication} Jusqu'à 12 mois, les modes simple et composé donnent le même résultat.`
        : explication;
}

function decrireVersements({ versementInitial, versementMensuel }: ParametresEpargne): string {
    if (versementMensuel === 0) return `${formatFcfa(versementInitial)} en une fois`;
    if (versementInitial === 0) return `${formatFcfa(versementMensuel)} par mois`;
    return `${formatFcfa(versementInitial)} au départ, puis ${formatFcfa(versementMensuel)} par mois dès le premier mois`;
}

interface ResultatSimulationProps {
    nomProduit: string;
    resultat: ResultatEpargne;
}

export function ResultatSimulation({ nomProduit, resultat }: ResultatSimulationProps) {
    const { parametres, lignes, totalVerse, totalInterets, capitalFinal } = resultat;
    const titreRef = useRef<HTMLHeadingElement>(null);

    // Le résultat apparaît sous le formulaire : le focus y amène la vue et le lecteur d'écran
    useEffect(() => {
        titreRef.current?.focus();
    }, [resultat]);

    const rappel = [
        ['Versements', decrireVersements(parametres)],
        ['Taux annuel', `${parametres.tauxAnnuel.toLocaleString('fr-FR')} %`],
        ['Durée', formatDuree(parametres.dureeMois)],
        ["Mode d'intérêt", parametres.modeInteret === 'simple' ? 'Simple' : 'Composé'],
    ];

    return (
        <section aria-labelledby="resultat-titre" className="bg-white rounded-xl shadow-lg border border-gray-200 p-4 sm:p-6 space-y-6">
            <h2 id="resultat-titre" ref={titreRef} tabIndex={-1} className="text-2xl font-bold text-gray-800 outline-none scroll-mt-4">
                Résultat : {nomProduit}
            </h2>

            <dl className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-lg bg-gray-50 p-4">
                    <dt className="text-sm text-gray-600">Total versé</dt>
                    <dd className="text-xl font-bold text-gray-800 tabular-nums">{formatFcfa(totalVerse)}</dd>
                </div>
                <div className="rounded-lg bg-emerald-50 p-4">
                    <dt className="text-sm text-gray-600">Intérêts gagnés</dt>
                    <dd className="text-xl font-bold text-emerald-700 tabular-nums">{formatFcfa(totalInterets)}</dd>
                </div>
                <div className="rounded-lg bg-blue-50 p-4">
                    <dt className="text-sm text-gray-600">Capital final</dt>
                    <dd className="text-xl font-bold text-blue-700 tabular-nums">{formatFcfa(capitalFinal)}</dd>
                </div>
            </dl>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                {rappel.map(([libelle, valeur]) => (
                    <div key={libelle}>
                        <dt className="text-gray-500">{libelle}</dt>
                        <dd className="font-medium text-gray-800">{valeur}</dd>
                    </div>
                ))}
            </dl>

            <p className="text-gray-700">{expliquer(parametres)}</p>

            <div className="overflow-x-auto rounded-lg border border-gray-200 focus-visible:outline-2 focus-visible:outline-blue-600" tabIndex={0} role="region" aria-label="Détail par année">
                <table className="w-full text-sm text-right text-gray-800 tabular-nums whitespace-nowrap">
                    <caption className="px-4 py-3 text-left font-semibold">Détail par année (montants en FCFA)</caption>
                    <thead className="bg-gray-50 text-gray-600">
                        <tr>
                            <th scope="col" className="px-4 py-3 text-left font-medium">Année</th>
                            <th scope="col" className="px-4 py-3 font-medium">Versements</th>
                            <th scope="col" className="px-4 py-3 font-medium">Intérêts</th>
                            <th scope="col" className="px-4 py-3 font-medium">Intérêts cumulés</th>
                            <th scope="col" className="px-4 py-3 font-medium">Capital en fin d&apos;année</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                        {lignes.map((ligne) => (
                            <tr key={ligne.annee}>
                                <th scope="row" className="px-4 py-3 text-left font-medium">
                                    {ligne.annee}{ligne.mois < 12 && ` (${ligne.mois} mois)`}
                                </th>
                                <td className="px-4 py-3">{ligne.versements.toLocaleString('fr-FR')}</td>
                                <td className="px-4 py-3 text-emerald-700 font-medium">{ligne.interets.toLocaleString('fr-FR')}</td>
                                <td className="px-4 py-3">{ligne.interetsCumules.toLocaleString('fr-FR')}</td>
                                <td className="px-4 py-3 font-semibold">{ligne.capitalFin.toLocaleString('fr-FR')}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <p className="text-sm text-gray-500">
                Simulation indicative, hors frais et fiscalité. Elle n&apos;a pas de valeur contractuelle.
            </p>
        </section>
    );
}
