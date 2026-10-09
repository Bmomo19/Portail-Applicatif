// src/app/procedures/[id]/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Procedure } from '@/types/procedure';
import { ArrowLeft, Loader2, Download } from 'lucide-react';

export default function ProcedureViewerPage() {
    const params = useParams();
    const router = useRouter();
    const [procedure, setProcedure] = useState<Procedure | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchProcedure();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [params.id]);

    const fetchProcedure = async () => {
        try {
            setIsLoading(true);
            const res = await fetch(`/api/procedures/${params.id}`);
            if (!res.ok) {
                throw new Error('Procédure non trouvée');
            }
            const data = await res.json();
            setProcedure(data.procedure);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Une erreur inconnue est survenue');
        } finally {
            setIsLoading(false);
        }
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="text-center">
                    <Loader2 size={48} className="text-blue-600 animate-spin mx-auto mb-4" />
                    <p className="text-gray-600">Chargement de la procédure...</p>
                </div>
            </div>
        );
    }

    if (error || !procedure) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="text-center">
                    <p className="text-red-600 mb-4">{error || 'Procédure non trouvée'}</p>
                    <button
                        onClick={() => router.push('/procedures')}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                    >
                        Retour aux procédures
                    </button>
                </div>
            </div>
        );
    }

    // Téléchargement bloqué : on masque la barre d'outils de la visionneuse (Chrome/Edge).
    // C'est dissuasif seulement, le navigateur permet toujours d'enregistrer le PDF.
    // ?v= : nouvelle URL à chaque version, pour ne jamais afficher un PDF en cache périmé.
    const pdfUrl = `/api/procedures/${procedure.id}/fichier?v=${encodeURIComponent(procedure.version)}`
        + (procedure.telechargementAutorise ? '' : '#toolbar=0');

    return (
        <div className="flex flex-col h-screen bg-gray-50">
            <div className="bg-white border-b shadow-sm px-6 py-3 flex items-center gap-4">
                <button onClick={() => router.push('/procedures')} className="text-gray-600 hover:text-gray-900 transition-colors p-2 hover:bg-gray-100 rounded-lg" title="Retour">
                    <ArrowLeft size={20} />
                </button>
                <div className="border-l pl-4 flex-1 min-w-0">
                    <h1 className="text-lg font-semibold text-gray-900 truncate">{procedure.titre}</h1>
                    <p className="text-sm text-gray-500">
                        <span className="font-mono font-semibold text-emerald-700">{procedure.reference}</span>
                        {' · '}v{procedure.version}
                        {' · '}{procedure.categorieNom}
                        {' · '}en vigueur depuis le {new Date(procedure.dateVersion).toLocaleDateString('fr-FR')}
                    </p>
                </div>
                {procedure.telechargementAutorise && (
                    <a
                        href={`/api/procedures/${procedure.id}/fichier?download=1`}
                        className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors flex items-center gap-2"
                    >
                        <Download size={16} />
                        Télécharger
                    </a>
                )}
            </div>

            <iframe
                src={pdfUrl}
                title={`${procedure.reference} — ${procedure.titre}`}
                className="flex-1 w-full bg-white"
            />
        </div>
    );
}
