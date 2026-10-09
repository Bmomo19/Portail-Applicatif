'use client';

import { BarChart3 } from 'lucide-react';

interface CategoryFilterProps {
    categories: { id: string; name: string }[];
    selected: string | null;
    onSelect: (categoryId: string | null) => void;
    allLabel?: string;
}

// Onglets de filtrage par catégorie (Espace Reporting, Espace Procédures)
export function CategoryFilter({ categories, selected, onSelect, allLabel = 'Tous les rapports' }: CategoryFilterProps) {
    return (
        <div className="flex gap-3 mb-8 overflow-x-auto pb-2 scrollbar-thin">
            <button
                onClick={() => onSelect(null)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg whitespace-nowrap transition-all ${selected === null
                        ? 'bg-blue-600 text-white shadow-md'
                        : 'bg-white border border-gray-200 text-gray-700 hover:border-blue-300 hover:bg-blue-50'
                    }`}
            >
                <BarChart3 size={18} />
                {allLabel}
            </button>

            {categories?.map((category) => {

                return (
                    <button
                        key={category.id}
                        onClick={() => onSelect(category.id)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg whitespace-nowrap transition-all ${selected === category.id
                                ? 'bg-blue-600 text-white shadow-md'
                                : 'bg-white border border-gray-200 text-gray-700 hover:border-blue-300 hover:bg-blue-50'
                            }`}
                    >
                        {category.name}
                    </button>
                );
            })}
        </div>
    );
}