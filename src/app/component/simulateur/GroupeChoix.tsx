interface Choix<T extends string> {
    valeur: T;
    libelle: string;
    description?: string;
    desactive?: boolean;
}

interface GroupeChoixProps<T extends string> {
    nom: string;
    titre: string;
    choix: Choix<T>[];
    valeur: T | null;
    onChange: (valeur: T) => void;
}

// Boutons radio natifs présentés en cartes : navigation au clavier sans code supplémentaire
export function GroupeChoix<T extends string>({ nom, titre, choix, valeur, onChange }: GroupeChoixProps<T>) {
    return (
        <fieldset className="min-w-0">
            <legend className="text-sm font-medium text-gray-700 mb-2">{titre}</legend>
            <div className="flex flex-col sm:flex-row gap-3">
                {choix.map((option) => (
                    <label
                        key={option.valeur}
                        className={`flex flex-1 items-start gap-3 rounded-lg border p-4 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-blue-500 ${option.desactive
                            ? 'border-gray-200 bg-gray-50 cursor-not-allowed'
                            : valeur === option.valeur
                                ? 'border-blue-600 bg-blue-50 cursor-pointer'
                                : 'border-gray-300 bg-white hover:bg-gray-50 cursor-pointer'
                            }`}
                    >
                        <input
                            type="radio"
                            name={nom}
                            value={option.valeur}
                            checked={valeur === option.valeur}
                            disabled={option.desactive}
                            onChange={() => onChange(option.valeur)}
                            className="mt-1 accent-blue-600 outline-none"
                        />
                        <span>
                            <span className={`block font-semibold ${option.desactive ? 'text-gray-500' : 'text-gray-800'}`}>
                                {option.libelle}
                            </span>
                            {option.description && <span className="block text-sm text-gray-500">{option.description}</span>}
                        </span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}
