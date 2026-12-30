interface Choix<T extends string> {
    valeur: T;
    libelle: string;
    desactive?: boolean;
}

interface GroupeChoixProps<T extends string> {
    nom: string;
    titre: string;
    choix: Choix<T>[];
    valeur: T;
    onChange: (valeur: T) => void;
    onglets?: boolean; // présentation en onglets, titre réservé aux lecteurs d'écran
}

// Boutons radio natifs, masqués visuellement : navigation au clavier sans code supplémentaire
export function GroupeChoix<T extends string>({ nom, titre, choix, valeur, onChange, onglets = false }: GroupeChoixProps<T>) {
    const styleOption = ({ valeur: option, desactive }: Choix<T>) => {
        if (onglets) {
            if (desactive) return 'font-semibold text-gray-500 cursor-not-allowed';
            return `font-semibold cursor-pointer ${option === valeur ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-600'}`;
        }
        return `border cursor-pointer ${option === valeur
            ? 'border-blue-600 bg-blue-50 text-blue-700'
            : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-50'}`;
    };

    return (
        <fieldset className="min-w-0">
            <legend className={onglets ? 'sr-only' : 'text-sm font-medium text-gray-700 mb-2'}>{titre}</legend>
            <div className={onglets ? 'flex gap-1 p-1 bg-gray-100 rounded-lg' : 'flex flex-wrap gap-2'}>
                {choix.map((option) => (
                    <label
                        key={option.valeur}
                        className={`relative flex flex-auto items-center justify-center min-h-11 px-3 rounded-lg text-center transition-colors has-focus-visible:ring-2 has-focus-visible:ring-blue-500 ${styleOption(option)}`}
                    >
                        <input
                            type="radio"
                            name={nom}
                            value={option.valeur}
                            checked={valeur === option.valeur}
                            disabled={option.desactive}
                            onChange={() => onChange(option.valeur)}
                            className="sr-only"
                        />
                        {option.libelle}
                    </label>
                ))}
            </div>
        </fieldset>
    );
}
