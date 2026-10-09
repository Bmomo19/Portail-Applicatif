// src/app/procedures/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Procedure, ProcedureCategorie } from '@/types/procedure';
import { Search, Grid, List, RefreshCw, Settings } from 'lucide-react';
import { ProcedureCard } from '../component/procedures/ProcedureCard';
import { CategoryFilter } from '../component/reports/CategoryFilter';

export default function ProceduresPage() {
    const router = useRouter();
    const [procedures, setProcedures] = useState<Procedure[]>([]);
    const [categories, setCategories] = useState<ProcedureCategorie[]>([]);
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchData();
    }, []);

    // Toutes les procédures actives sont chargées une fois : le filtre par catégorie est local
    const fetchData = async () => {
        setIsLoading(true);
        setError(null);
        try {
            const [proceduresRes, categoriesRes] = await Promise.all([
                fetch('/api/procedures'),
                fetch('/api/procedures/categories'),
            ]);
            const proceduresData = await proceduresRes.json();
            const categoriesData = await categoriesRes.json();

            if (!proceduresRes.ok || !categoriesRes.ok) {
                throw new Error(proceduresData.error || categoriesData.error || 'Erreur de chargement');
            }

            setProcedures(proceduresData.procedures || []);
            setCategories(categoriesData.categories || []);
        } catch (err) {
            console.error('Erreur lors du chargement des procédures:', err);
            setError(err instanceof Error ? err.message : 'Erreur inconnue');
        } finally {
            setIsLoading(false);
        }
    };

    const query = searchQuery.toLowerCase();
    const filteredProcedures = procedures.filter(procedure =>
        (selectedCategory === null || String(procedure.categorieId) === selectedCategory) &&
        (procedure.reference.toLowerCase().includes(query) ||
            procedure.titre.toLowerCase().includes(query) ||
            procedure.description?.toLowerCase().includes(query))
    );

    // Onglet « Toutes » : regroupement par catégorie, dans l'ordre des catégories
    const groups = selectedCategory === null
        ? categories
            .map(category => ({
                category,
                procedures: filteredProcedures.filter(p => p.categorieId === category.id),
            }))
            .filter(group => group.procedures.length > 0)
        : [{ category: null, procedures: filteredProcedures }];

    const renderGrid = (items: Procedure[]) => (
        <div className={`grid gap-6 ${viewMode === 'grid'
            ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
            : 'grid-cols-1'
            }`}>
            {items.map(procedure => (
                <ProcedureCard
                    key={procedure.id}
                    procedure={procedure}
                    viewMode={viewMode}
                    onOpen={() => router.push(`/procedures/${procedure.id}`)}
                />
            ))}
        </div>
    );

    return (
        <div className='min-h-screen bg-linear-to-br from-blue-50 to-indigo-100'>
            <div className="container mx-auto px-4 py-8">
                {/* Header */}
                <div className="mb-8">
                    <h1 className="text-4xl font-bold text-gray-800 mb-4">Espace Procédures</h1>
                    <p className="text-xl text-gray-600 mb-6">
                        Consultez les procédures internes en vigueur
                    </p>
                </div>

                {/* Filtres */}
                <div className="flex flex-col md:flex-row gap-4 mb-6">
                    <div className="flex-1 relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                        <input
                            type="text"
                            placeholder="Rechercher par référence, titre ou description..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 font-semibold text-black border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div className="flex bg-white rounded-lg p-1 border">
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`p-2 rounded transition-colors ${viewMode === 'grid'
                                ? 'bg-blue-500 text-white'
                                : 'text-gray-500 hover:text-gray-700'
                                }`}
                            aria-label="Vue en grille"
                        >
                            <Grid className="w-5 h-5" />
                        </button>
                        <button
                            onClick={() => setViewMode('list')}
                            className={`p-2 rounded transition-colors ${viewMode === 'list'
                                ? 'bg-blue-500 text-white'
                                : 'text-gray-500 hover:text-gray-700'
                                }`}
                            aria-label="Vue en liste"
                        >
                            <List className="w-5 h-5" />
                        </button>
                    </div>

                    <button
                        onClick={fetchData}
                        className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors disabled:opacity-50"
                        disabled={isLoading}
                        aria-label="Actualiser les procédures"
                    >
                        <RefreshCw className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} />
                        <span>Actualiser</span>
                    </button>
                    <div className="flex bg-white rounded-lg p-1 border">
                        <button
                            onClick={() => router.push('/procedures/admin')}
                            className={`p-2 rounded transition-colors bg-blue-500 text-white`}
                            aria-label="Administration des procédures"
                        >
                            <Settings />
                        </button>
                    </div>
                </div>

                <CategoryFilter
                    categories={categories
                        .filter(category => category.count > 0)
                        .map(category => ({ id: String(category.id), name: category.name }))}
                    selected={selectedCategory}
                    onSelect={setSelectedCategory}
                    allLabel="Toutes les procédures"
                />

                {/* Liste des procédures */}
                {isLoading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {[1, 2, 3, 4, 5, 6].map(i => (
                            <div key={i} className="bg-gray-100 rounded-lg h-64 animate-pulse" />
                        ))}
                    </div>
                ) : error ? (
                    <div className="text-center py-12">
                        <p className="text-red-600 mb-4">Impossible de charger les procédures : {error}</p>
                        <button
                            onClick={fetchData}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                        >
                            Réessayer
                        </button>
                    </div>
                ) : filteredProcedures.length === 0 ? (
                    <div className="text-center py-12 text-gray-500">
                        Aucune procédure trouvée
                    </div>
                ) : (
                    <div className="space-y-10">
                        {groups.map(group => (
                            <section key={group.category?.id ?? 'selection'}>
                                {group.category && (
                                    <h2 className="text-2xl font-semibold text-gray-800 mb-4">
                                        {group.category.name}
                                        <span className="ml-2 text-base font-normal text-gray-500">({group.procedures.length})</span>
                                    </h2>
                                )}
                                {renderGrid(group.procedures)}
                            </section>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
