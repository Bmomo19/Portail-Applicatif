import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { normaliser } from '@/utils/texte';
import { ProduitEpargne } from '@/types/simulateur';

interface SelecteurProduitProps {
    libelle: string;
    produits: ProduitEpargne[];
    produit: ProduitEpargne | undefined;
    onChange: (id: string) => void;
}

// Liste déroulante avec recherche : tient sur une ligne quel que soit le nombre de types.
// Les flèches parcourent la liste sans rien sélectionner, Entrée valide.
export function SelecteurProduit({ libelle, produits, produit, onChange }: SelecteurProduitProps) {
    const [ouvert, setOuvert] = useState(false);
    const [recherche, setRecherche] = useState('');
    const [indexActif, setIndexActif] = useState(0);
    const conteneurRef = useRef<HTMLDivElement>(null);
    const boutonRef = useRef<HTMLButtonElement>(null);

    const texte = normaliser(recherche.trim());
    const visibles = produits.filter((p) => normaliser(`${p.nom} ${p.description}`).includes(texte));
    const actif = visibles[indexActif];

    useEffect(() => {
        if (ouvert && actif) document.getElementById(`type-${actif.id}`)?.scrollIntoView({ block: 'nearest' });
    }, [ouvert, actif]);

    const ouvrir = () => {
        setRecherche('');
        setIndexActif(Math.max(0, produits.findIndex((p) => p.id === produit?.id)));
        setOuvert(true);
    };

    const fermer = () => {
        setOuvert(false);
        boutonRef.current?.focus();
    };

    const choisir = (id: string) => {
        if (id !== produit?.id) onChange(id);
        fermer();
    };

    const gererTouche = (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const pas = e.key === 'ArrowDown' ? 1 : -1;
            if (visibles.length > 0) setIndexActif((indexActif + pas + visibles.length) % visibles.length);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (actif) choisir(actif.id);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            fermer();
        }
    };

    return (
        <div
            ref={conteneurRef}
            className="relative"
            // Ferme la liste quand le focus en sort (clic ailleurs ou touche Tab)
            onBlur={(e) => {
                if (!conteneurRef.current?.contains(e.relatedTarget)) setOuvert(false);
            }}
        >
            <span id="type-libelle" className="block text-sm font-medium text-gray-700 mb-2">{libelle}</span>
            <button
                ref={boutonRef}
                type="button"
                id="type-bouton"
                aria-haspopup="listbox"
                aria-expanded={ouvert}
                aria-labelledby="type-libelle type-bouton"
                onClick={() => (ouvert ? fermer() : ouvrir())}
                className="w-full min-h-15 px-4 py-2 flex items-center justify-between gap-3 text-left bg-white border border-blue-600 rounded-lg cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
                <span className="min-w-0">
                    <span className="block font-semibold text-gray-800">{produit ? produit.nom : 'Choisir un type'}</span>
                    {produit && <span className="block text-sm text-gray-500">{produit.description}</span>}
                </span>
                <ChevronDown size={20} className="shrink-0 text-blue-600" aria-hidden />
            </button>

            {ouvert && (
                <div className="absolute z-10 inset-x-0 top-full mt-2 bg-white border border-gray-300 rounded-lg shadow-xl overflow-hidden">
                    <div className="p-3 border-b border-gray-200">
                        <input
                            type="text"
                            role="combobox"
                            autoFocus
                            autoComplete="off"
                            aria-label="Rechercher un type"
                            aria-expanded
                            aria-controls="type-liste"
                            aria-activedescendant={actif ? `type-${actif.id}` : undefined}
                            placeholder={`Rechercher parmi ${produits.length} types`}
                            value={recherche}
                            onChange={(e) => { setRecherche(e.target.value); setIndexActif(0); }}
                            onKeyDown={gererTouche}
                            className="w-full px-3 py-2 text-black border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                    {/* tabIndex -1 : la liste défile à la souris sans devenir une étape du clavier ni perdre le focus du composant */}
                    <div id="type-liste" role="listbox" aria-labelledby="type-libelle" tabIndex={-1} className="max-h-80 overflow-y-auto outline-none">
                        {visibles.map((p) => (
                            <div
                                key={p.id}
                                id={`type-${p.id}`}
                                role="option"
                                aria-selected={p.id === produit?.id}
                                onClick={() => choisir(p.id)}
                                onMouseMove={() => setIndexActif(visibles.indexOf(p))}
                                className={`min-h-11 px-4 py-2 flex items-center justify-between gap-3 cursor-pointer text-gray-800 ${p === actif ? 'bg-blue-50' : ''}`}
                            >
                                {p.nom}
                                {p.id === produit?.id && <Check size={16} className="shrink-0 text-blue-600" aria-hidden />}
                            </div>
                        ))}
                    </div>
                    {visibles.length === 0 && (
                        <p role="status" className="p-4 text-sm text-gray-600">Aucun type ne correspond. Essayez un autre mot.</p>
                    )}
                </div>
            )}
        </div>
    );
}
