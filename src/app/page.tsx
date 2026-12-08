'use client';
import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { RefreshCw, Search, Grid, List, AlertCircle, Loader, Star } from 'lucide-react';
import { Application } from '@/types/application';
import ApplicationCard from '@/app/component/ApplicationCard';
import AssistanceCard from '@/app/component/AssistanceCard';
import AssistanceModal from '@/app/component/AssistanceModal';
import Image from 'next/image';

// Espaces intégrés au portail : recherchables et ajoutables aux favoris comme les autres
// applications. Ids négatifs, stables et sans collision avec les ids AUTO_INCREMENT de la base.
const ESPACES_INTERNES: Application[] = [
  { id: -1, appname: 'Espace Reporting', applink: '/reports', description: 'Accéder à tous vos rapports' },
  { id: -2, appname: 'Espace Communication', applink: '/campagnes', description: 'Consulter les vidéos de communication interne' },
  { id: -3, appname: 'Espace Procédures', applink: '/procedures', description: 'Consulter les procédures internes' },
  { id: -4, appname: 'Simulateur d\'intérêt', applink: '/simulateur', description: 'Estimer les intérêts d\'une épargne' },
];

// Comparaison insensible à la casse et aux accents (« procedure » trouve « Procédures »)
const normaliser = (texte: string) => texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const HomePage: React.FC = () => {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [favorites, setFavorites] = useState<number[]>([]);
  const [showAssistanceModal, setShowAssistanceModal] = useState(false);
  const [showOnlyFavorites, setShowOnlyFavorites] = useState(false);

  // Charger les favoris depuis localStorage au montage
  useEffect(() => {
    const savedFavorites = localStorage.getItem('app_favorites');
    if (savedFavorites) {
      try {
        setFavorites(JSON.parse(savedFavorites));
      } catch (e) {
        console.error('Erreur lors du chargement des favoris:', e);
      }
    }
  }, []);

  // Sauvegarder les favoris dans localStorage à chaque changement
  useEffect(() => {
    localStorage.setItem('app_favorites', JSON.stringify(favorites));
  }, [favorites]);

  const fetchApplications = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/applications');
      if (!response.ok) {
        throw new Error(`Erreur ${response.status}: ${response.statusText}`);
      }
      const data = await response.json();

      if (Array.isArray(data)) {
        setApplications(data);
      } else {
        throw new Error('Format de données invalide');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur inconnue';
      setError(errorMessage);
      console.error('Erreur lors du chargement des applications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  const toggleFavorite = (appId: number, event: React.MouseEvent) => {
    event.stopPropagation(); // Empêcher l'ouverture de l'application
    setFavorites(prev => {
      const newFavorites = prev.includes(appId)
        ? prev.filter(id => id !== appId)
        : [...prev, appId];
      return newFavorites;
    });
  };

  const allApplications = [...ESPACES_INTERNES, ...applications];
  const recherche = normaliser(searchTerm);

  const filteredApplications = allApplications
    .filter(app => {
      const matchesSearch = normaliser(app.appname).includes(recherche) ||
        normaliser(app.description ?? '').includes(recherche);
      const matchesFavoriteFilter = !showOnlyFavorites || favorites.includes(app.id);
      return matchesSearch && matchesFavoriteFilter;
    })
    .sort((a, b) => {
      // Trier : favoris en premier, puis espaces internes, puis par nom
      const aIsFav = favorites.includes(a.id);
      const bIsFav = favorites.includes(b.id);
      if (aIsFav !== bIsFav) return aIsFav ? -1 : 1;

      const aIsEspace = a.id < 0;
      const bIsEspace = b.id < 0;
      if (aIsEspace !== bIsEspace) return aIsEspace ? -1 : 1;

      return a.appname.localeCompare(b.appname);
    });

  const handleAppClick = (lien: string) => {
    window.open(lien, '_blank', 'noopener,noreferrer');
  };

  // Ignore les favoris orphelins (application supprimée, anciens ids des espaces)
  const favoriteCount = allApplications.filter(app => favorites.includes(app.id)).length;

  if (loading) {
    return (
      <>
        <Head>
          <title>Portail d&apos;Applications - Chargement...</title>
        </Head>
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
          <div className="text-center">
            <Loader className="w-12 h-12 animate-spin text-blue-600 mx-auto mb-4" />
            <p className="text-lg text-gray-600">Chargement des applications...</p>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Head>
        <title>Portail d&apos;Applications Phoenix</title>
        <meta name="description" content="Portail centralisé pour accéder à toutes vos applications" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </Head>

      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="container mx-auto px-6 py-8">
          {/* Header */}
          <div className="text-center mb-8">
            <div className='justify-items-center mb-4'>
              <Image alt='fidra' src='/logo_fidra.png' width={200} height={100} />
            </div>
            <h1 className="text-4xl font-bold text-gray-800 mb-4">
              Portail Applicatif Phoenix
            </h1>
            <p className="text-xl text-gray-600 mb-6">
              Accédez rapidement à toutes les plateformes
            </p>

            {/* Messages défilants */}
            {/* <ScrollingMessages className="mb-6 max-w-4xl mx-auto" /> */}

            {error && (
              <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg mb-6 max-w-2xl mx-auto flex items-center">
                <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Contrôles */}
          <div className="flex flex-col sm:flex-row justify-between items-center mb-8 space-y-4 sm:space-y-0">
            {/* Barre de recherche */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Rechercher une application..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-3 font-semibold text-black border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>

            <div className="flex items-center space-x-4">
              {/* Filtre favoris */}
              <button
                onClick={() => setShowOnlyFavorites(!showOnlyFavorites)}
                className={`px-4 py-2 rounded-lg flex items-center space-x-2 transition-all ${showOnlyFavorites
                  ? 'bg-yellow-500 text-white shadow-lg'
                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                  }`}
                aria-label="Afficher uniquement les favoris"
              >
                <Star className={`w-5 h-5 ${showOnlyFavorites ? 'fill-white' : ''}`} />
                <span className="font-medium">
                  Favoris {favoriteCount > 0 && `(${favoriteCount})`}
                </span>
              </button>

              {/* Toggle vue */}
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

              {/* Bouton refresh */}
              <button
                onClick={fetchApplications}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors disabled:opacity-50"
                disabled={loading}
                aria-label="Actualiser les applications"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                <span>Actualiser</span>
              </button>
            </div>
          </div>

          {/* Liste des applications */}
          {filteredApplications.length === 0 && !loading ? (
            <div className="text-center py-12">
              <p className="text-xl text-gray-500">
                {showOnlyFavorites
                  ? 'Aucun favori sélectionné. Cliquez sur l\'étoile pour ajouter des applications à vos favoris.'
                  : searchTerm
                    ? 'Aucune application trouvée pour cette recherche'
                    : 'Aucune application disponible'}
              </p>
            </div>
          ) : (
            <div className={
              viewMode === 'grid'
                ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
                : "space-y-4"
            }>
              {/* Carte Assistance toujours en premier */}
              {!searchTerm && !showOnlyFavorites && (
                <AssistanceCard onClick={() => setShowAssistanceModal(true)} viewMode={viewMode} />
              )}

              {/* Espaces internes et applications, filtrés et triés */}
              {filteredApplications.map((app) => (
                <ApplicationCard key={app.id} application={app} viewMode={viewMode} onClick={handleAppClick} isFavorite={favorites.includes(app.id)} onToggleFavorite={(e) => toggleFavorite(app.id, e)} />
              ))}
            </div>
          )}

          {/* Footer */}
          <div className="mt-16 text-center text-gray-500">
            <p>
              {filteredApplications.length} application(s)
              {searchTerm && ` trouvée(s) pour "${searchTerm}"`}
              {showOnlyFavorites && ` dans vos favoris`}
            </p>
          </div>
        </div>
      </div>

      {/* Modal d'assistance */}
      <AssistanceModal isOpen={showAssistanceModal} onClose={() => setShowAssistanceModal(false)} />
    </>
  );
};

export default HomePage;