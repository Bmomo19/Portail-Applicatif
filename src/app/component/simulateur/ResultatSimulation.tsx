import React, { useEffect, useRef } from 'react';
import { Printer } from 'lucide-react';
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
    /** Moment où la simulation a été calculée, affiché sur le rapport imprimé */
    dateSimulation: Date;
}

export function ResultatSimulation({ nomProduit, resultat, dateSimulation }: ResultatSimulationProps) {
    const { parametres, lignes, totalVerse, totalInterets, capitalFinal } = resultat;
    const titreRef = useRef<HTMLHeadingElement>(null);

    // Sur petit écran, le résultat est sous le formulaire : le focus y amène la vue et le lecteur d'écran
    useEffect(() => {
        titreRef.current?.focus();
    }, [resultat]);

    const imprimer = () => {
        const titreOrigine = document.title;
        const jour = dateSimulation.toLocaleDateString('sv-SE'); // AAAA-MM-JJ
        // Le titre du document sert de nom de fichier proposé pour le PDF
        document.title = `Simulation - ${nomProduit} - ${jour}`;
        window.addEventListener('afterprint', () => { document.title = titreOrigine; }, { once: true });
        window.print();
    };

    const rappel = [
        ['Versements', decrireVersements(parametres)],
        ['Taux annuel', `${parametres.tauxAnnuel.toLocaleString('fr-FR')} %`],
        ['Durée', formatDuree(parametres.dureeMois)],
        ["Mode d'intérêt", parametres.modeInteret === 'simple' ? 'Simple' : 'Composé'],
    ];

    return (
        <section aria-labelledby="resultat-titre" className="bg-white rounded-xl shadow-lg border border-gray-200 p-4 sm:p-6 space-y-6 print:shadow-none print:border-0 print:rounded-none print:p-0">
            <header className="hidden print:block border-b border-gray-300 pb-3">
                <p className="text-xl font-bold text-gray-800">FIDRA — Simulateur d&apos;intérêt</p>
                <p className="text-sm text-gray-600">
                    Simulation du {dateSimulation.toLocaleDateString('fr-FR')} à {dateSimulation.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                </p>
            </header>

            <div className="flex items-start justify-between gap-4">
                <h2 id="resultat-titre" ref={titreRef} tabIndex={-1} className="text-lg font-semibold text-gray-800 outline-none scroll-mt-4">
                    Résultat : {nomProduit}
                </h2>
                <button
                    type="button"
                    onClick={imprimer}
                    className="print:hidden inline-flex shrink-0 items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                    <Printer size={16} aria-hidden />
                    Imprimer / PDF
                </button>
            </div>

            <dl className="flex flex-wrap gap-x-10 gap-y-4 tabular-nums">
                <div className="w-full">
                    <dt className="text-gray-600">Capital final</dt>
                    <dd className="text-3xl sm:text-4xl font-bold text-blue-700">{formatFcfa(capitalFinal)}</dd>
                </div>
                <div>
                    <dt className="text-sm text-gray-600">Total versé</dt>
                    <dd className="text-xl font-bold text-gray-800">{formatFcfa(totalVerse)}</dd>
                </div>
                <div>
                    <dt className="text-sm text-gray-600">Intérêts gagnés</dt>
                    <dd className="text-xl font-bold text-emerald-700">{formatFcfa(totalInterets)}</dd>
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

            <p className="text-sm text-gray-600">
                Capital en fin d&apos;année = capital en début d&apos;année + versements + intérêts. Il devient le capital de départ de l&apos;année suivante.{' '}
                {parametres.modeInteret === 'simple'
                    ? 'Les intérêts sont calculés sur les sommes versées uniquement.'
                    : 'Les intérêts sont calculés sur le capital, intérêts des années précédentes compris.'}
            </p>

            <div className="overflow-auto max-h-112 print:max-h-none print:overflow-visible rounded-lg border border-gray-200 focus-visible:outline-2 focus-visible:outline-blue-600" tabIndex={0} role="region" aria-label="Détail par année">
                <table className="w-full text-sm text-right text-gray-800 tabular-nums whitespace-nowrap [&_td]:px-3 [&_th]:px-3 print:[&_td]:py-1.5 print:[&_th]:py-1.5">
                    <caption className="px-4 py-3 text-left font-semibold">Détail par année (montants en FCFA)</caption>
                    <thead className="bg-gray-50 text-gray-600 align-bottom [&_th]:whitespace-normal">
                        <tr>
                            <th scope="col" className="px-4 py-3 text-left font-medium">Année</th>
                            <th scope="col" className="px-4 py-3 font-medium">Capital en début d&apos;année</th>
                            <th scope="col" className="px-4 py-3 font-medium">+ Versements de l&apos;année</th>
                            <th scope="col" className="px-4 py-3 font-medium">+ Intérêts de l&apos;année</th>
                            <th scope="col" className="px-4 py-3 font-medium">= Capital en fin d&apos;année</th>
                            <th scope="col" className="px-4 py-3 font-medium">Intérêts cumulés</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                        {lignes.map((ligne, i) => (
                            <tr key={ligne.annee} className="print:break-inside-avoid">
                                <th scope="row" className="px-4 py-3 text-left font-medium">
                                    {ligne.annee}{ligne.mois < 12 && ` (${ligne.mois} mois)`}
                                </th>
                                {/* Le dépôt initial est compté dans les versements de l'année 1 */}
                                <td className="px-4 py-3 text-gray-600">{(i === 0 ? 0 : lignes[i - 1].capitalFin).toLocaleString('fr-FR')}</td>
                                <td className="px-4 py-3">{ligne.versements.toLocaleString('fr-FR')}</td>
                                <td className="px-4 py-3 text-emerald-700 font-medium">{ligne.interets.toLocaleString('fr-FR')}</td>
                                <td className="px-4 py-3 font-semibold">{ligne.capitalFin.toLocaleString('fr-FR')}</td>
                                <td className="px-4 py-3 text-gray-600">{ligne.interetsCumules.toLocaleString('fr-FR')}</td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot className="print:table-row-group border-t-2 border-gray-300 bg-gray-50 font-semibold">
                        <tr className="print:break-inside-avoid">
                            <th scope="row" className="px-4 py-3 text-left">Total</th>
                            <td className="px-4 py-3"></td>
                            <td className="px-4 py-3">{totalVerse.toLocaleString('fr-FR')}</td>
                            <td className="px-4 py-3 text-emerald-700">{totalInterets.toLocaleString('fr-FR')}</td>
                            <td className="px-4 py-3">{capitalFinal.toLocaleString('fr-FR')}</td>
                            <td className="px-4 py-3"></td>
                        </tr>
                    </tfoot>
                </table>
            </div>

            {/* <p className="text-sm text-gray-500">
                Simulation indicative, hors frais de dossiers. Elle n&apos;a pas de valeur contractuelle.
            </p> */}
        </section>
    );
}
