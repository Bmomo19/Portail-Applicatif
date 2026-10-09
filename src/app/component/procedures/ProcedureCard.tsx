'use client';

import { Procedure } from '@/types/procedure';
import { FileText, Eye, Download } from 'lucide-react';

interface ProcedureCardProps {
  procedure: Procedure;
  viewMode: 'grid' | 'list';
  onOpen: () => void;
}

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString('fr-FR');
}

function DownloadLink({ procedure, className }: { procedure: Procedure; className: string }) {
  if (!procedure.telechargementAutorise) return null;
  return (
    <a
      href={`/api/procedures/${procedure.id}/fichier?download=1`}
      className={className}
      title="Télécharger le PDF"
      onClick={(e) => e.stopPropagation()}
    >
      <Download size={16} />
    </a>
  );
}

export function ProcedureCard({ procedure, viewMode, onOpen }: ProcedureCardProps) {
  const meta = (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-mono font-semibold">{procedure.reference}</span>
      <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-600">v{procedure.version}</span>
      <span className="text-gray-400">Mise à jour le {formatDate(procedure.dateVersion)}</span>
    </div>
  );

  if (viewMode === 'list') {
    return (
      <div className="bg-white border rounded-lg p-4 hover:shadow-lg transition-shadow flex items-center gap-6">
        <div className="flex-shrink-0">
          <div className="w-16 h-16 bg-emerald-100 rounded-lg flex items-center justify-center">
            <FileText size={32} className="text-emerald-600" />
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="text-xl font-semibold mb-1 text-gray-800">{procedure.titre}</h3>
          {procedure.description && <p className="text-gray-600 mb-2">{procedure.description}</p>}
          {meta}
        </div>

        <div className="flex items-center gap-2">
          <DownloadLink
            procedure={procedure}
            className="p-2.5 border border-emerald-600 text-emerald-700 rounded-lg hover:bg-emerald-50 transition-colors"
          />
          <button onClick={onOpen} className="px-6 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors flex items-center gap-2">
            Consulter
            <Eye size={16} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border rounded-lg p-4 hover:shadow-lg transition-all hover:-translate-y-1 flex flex-col">
      <div className="w-12 h-12 bg-emerald-100 rounded-lg flex items-center justify-center mb-4">
        <FileText size={24} className="text-emerald-600" />
      </div>

      <h3 className="text-lg font-semibold mb-2 text-gray-800">{procedure.titre}</h3>
      <p className="text-gray-600 text-sm mb-3 line-clamp-2">{procedure.description}</p>
      <div className="mb-4 mt-auto">{meta}</div>

      <div className="flex items-center gap-2">
        <button onClick={onOpen} className="flex-1 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2">
          Consulter
          <Eye size={16} />
        </button>
        <DownloadLink
          procedure={procedure}
          className="p-2.5 border border-emerald-600 text-emerald-700 rounded-lg hover:bg-emerald-50 transition-colors"
        />
      </div>
    </div>
  );
}
