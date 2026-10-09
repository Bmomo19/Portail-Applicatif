'use client';

import { Procedure, ProcedureCategorie, ProcedureVersion } from '@/types/procedure';
import { Loader2, Plus, Save, X, FileText, Pencil, Trash2, Upload, History } from 'lucide-react';
import React, { useState } from 'react';
import { PDF_EXTENSIONS, PDF_MAX_SIZE, REFERENCE_REGEX, VERSION_REGEX, nextVersion } from '@/utils/procedure';
import { EMAIL_REGEX } from '@/utils/validation';
import { getExtension } from '@/utils/file';
import { readError, uploadWithProgress } from '@/utils/http';

interface AdminProceduresComponentProps {
    procedures: Procedure[];
    categories: ProcedureCategorie[];
    isLoading: boolean;
    loadError?: string | null;
    fetchData: () => Promise<void>;
}

const EMPTY_FORM = {
    reference: '',
    titre: '',
    description: '',
    categorieId: '',
    version: '1.0',
    telechargementAutorise: true,
    email: '',
};

const INPUT_CLASS = 'w-full px-4 py-2.5 text-sm font-semibold text-gray-700 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none';

function inputClass(hasError: boolean) {
    return `${INPUT_CLASS} ${hasError ? 'border-red-300 bg-red-50' : 'border-gray-300'}`;
}

function formatDate(date: string | null | undefined) {
    return date ? new Date(date).toLocaleDateString('fr-FR') : '';
}

// Contrôle côté client du PDF choisi (le serveur refait les mêmes vérifications)
function validatePdf(file: File | null): string | null {
    if (!file) return 'Le fichier PDF est requis';
    if (!PDF_EXTENSIONS.includes(getExtension(file.name))) return 'Seuls les fichiers PDF sont acceptés';
    if (file.size > PDF_MAX_SIZE) return `Le PDF dépasse la taille maximale autorisée (${PDF_MAX_SIZE / (1024 * 1024)} Mo)`;
    return null;
}

function ProgressBar({ percent }: { percent: number }) {
    return (
        <div>
            <div className="flex justify-between text-sm text-gray-600 mb-1">
                <span>{percent < 100 ? 'Envoi du PDF…' : 'Enregistrement…'}</span>
                <span>{percent} %</span>
            </div>
            <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                <div className="h-full bg-blue-600 transition-all" style={{ width: `${percent}%` }} />
            </div>
        </div>
    );
}

const AdminProceduresComponent: React.FC<AdminProceduresComponentProps> = ({ procedures, categories, isLoading, loadError, fetchData }) => {

    // Fenêtre création / modification des métadonnées
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingProcedure, setEditingProcedure] = useState<Procedure | null>(null);
    const [formData, setFormData] = useState(EMPTY_FORM);
    const [pdfFile, setPdfFile] = useState<File | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [isSaving, setIsSaving] = useState(false);
    const [uploadProgress, setUploadProgress] = useState<number | null>(null);

    // Fenêtre nouvelle version
    const [versionProcedure, setVersionProcedure] = useState<Procedure | null>(null);
    const [versionForm, setVersionForm] = useState({ version: '', email: '' });

    // Fenêtre historique
    const [historyProcedure, setHistoryProcedure] = useState<Procedure | null>(null);
    const [versions, setVersions] = useState<ProcedureVersion[]>([]);
    const [isHistoryLoading, setIsHistoryLoading] = useState(false);
    const [historyError, setHistoryError] = useState<string | null>(null);

    const [actionError, setActionError] = useState<string | null>(null);

    const resetUploadState = () => {
        setPdfFile(null);
        setErrors({});
        setUploadProgress(null);
    };

    // procedure fournie : modification des métadonnées ; sinon création avec le PDF
    const openModal = (procedure?: Procedure) => {
        setEditingProcedure(procedure ?? null);
        setFormData(procedure
            ? {
                ...EMPTY_FORM,
                reference: procedure.reference,
                titre: procedure.titre,
                description: procedure.description ?? '',
                categorieId: String(procedure.categorieId),
                version: procedure.version,
            }
            : { ...EMPTY_FORM, categorieId: categories.length === 1 ? String(categories[0].id) : '' });
        resetUploadState();
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setEditingProcedure(null);
        setFormData(EMPTY_FORM);
        resetUploadState();
    };

    const validateForm = () => {
        const newErrors: Record<string, string> = {};

        if (!formData.reference.trim()) {
            newErrors.reference = 'La référence est requise';
        } else if (!REFERENCE_REGEX.test(formData.reference.trim())) {
            newErrors.reference = 'Lettres, chiffres, « . », « - » et « _ » uniquement';
        }

        if (!formData.titre.trim()) newErrors.titre = 'Le titre est requis';
        if (!formData.categorieId) newErrors.categorieId = 'La catégorie est requise';

        if (!formData.email.trim()) {
            newErrors.email = 'Votre email est requis';
        } else if (!EMAIL_REGEX.test(formData.email.trim())) {
            newErrors.email = 'Email invalide';
        }

        if (!editingProcedure) {
            if (!VERSION_REGEX.test(formData.version.trim())) newErrors.version = 'Version invalide (ex. 1.0)';
            const pdfError = validatePdf(pdfFile);
            if (pdfError) newErrors.fichier = pdfError;
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!validateForm()) return;

        setIsSaving(true);

        try {
            if (editingProcedure) {
                const response = await fetch(`/api/admin/procedures/${editingProcedure.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        reference: formData.reference.trim(),
                        titre: formData.titre.trim(),
                        description: formData.description.trim(),
                        categorieId: Number(formData.categorieId),
                        userModif: formData.email.trim(),
                    }),
                });

                if (!response.ok) {
                    throw new Error(await readError(response, 'Erreur lors de la modification'));
                }
            } else if (pdfFile) {
                // Champs texte avant le fichier : le serveur lit le corps au fil de l'eau
                const body = new FormData();
                body.append('reference', formData.reference.trim());
                body.append('titre', formData.titre.trim());
                body.append('description', formData.description.trim());
                body.append('categorieId', formData.categorieId);
                body.append('version', formData.version.trim());
                body.append('telechargementAutorise', formData.telechargementAutorise ? '1' : '0');
                body.append('userSaisie', formData.email.trim());
                body.append('fichier', pdfFile);

                setUploadProgress(0);
                await uploadWithProgress('/api/admin/procedures', body, setUploadProgress);
            }

            await fetchData();
            closeModal();
        } catch (error) {
            setErrors({ submit: error instanceof Error ? error.message : 'Erreur inconnue' });
            setUploadProgress(null);
        } finally {
            setIsSaving(false);
        }
    };

    const openVersionModal = (procedure: Procedure) => {
        setVersionProcedure(procedure);
        setVersionForm({ version: nextVersion(procedure.version), email: '' });
        resetUploadState();
    };

    const closeVersionModal = () => {
        setVersionProcedure(null);
        resetUploadState();
    };

    const handleVersionSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!versionProcedure) return;

        const newErrors: Record<string, string> = {};
        const version = versionForm.version.trim();
        if (!VERSION_REGEX.test(version)) {
            newErrors.version = 'Version invalide (ex. 1.1)';
        } else if (version === versionProcedure.version) {
            newErrors.version = 'Doit être différente de la version en vigueur';
        }
        if (!EMAIL_REGEX.test(versionForm.email.trim())) newErrors.email = 'Email invalide';
        const pdfError = validatePdf(pdfFile);
        if (pdfError) newErrors.fichier = pdfError;

        setErrors(newErrors);
        if (Object.keys(newErrors).length > 0 || !pdfFile) return;

        setIsSaving(true);
        try {
            const body = new FormData();
            body.append('version', version);
            body.append('userModif', versionForm.email.trim());
            body.append('fichier', pdfFile);

            setUploadProgress(0);
            await uploadWithProgress(`/api/admin/procedures/${versionProcedure.id}/version`, body, setUploadProgress);

            await fetchData();
            closeVersionModal();
        } catch (error) {
            setErrors({ submit: error instanceof Error ? error.message : 'Erreur inconnue' });
            setUploadProgress(null);
        } finally {
            setIsSaving(false);
        }
    };

    const openHistoryModal = async (procedure: Procedure) => {
        setHistoryProcedure(procedure);
        setVersions([]);
        setHistoryError(null);
        setIsHistoryLoading(true);

        try {
            const res = await fetch(`/api/admin/procedures/${procedure.id}/versions`);
            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || 'Erreur lors du chargement de l\'historique');
            }

            setVersions(data.versions || []);
        } catch (error) {
            setHistoryError(error instanceof Error ? error.message : 'Erreur inconnue');
        } finally {
            setIsHistoryLoading(false);
        }
    };

    const updateProcedure = async (
        procedure: Procedure,
        changes: { isactif?: boolean; telechargementAutorise?: boolean }
    ) => {
        setActionError(null);
        try {
            const response = await fetch(`/api/admin/procedures/${procedure.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(changes),
            });

            if (!response.ok) {
                throw new Error(await readError(response, 'Erreur lors de la mise à jour'));
            }

            await fetchData();
        } catch (error) {
            console.error('Error updating procedure:', error);
            setActionError(`${procedure.reference} : ${error instanceof Error ? error.message : 'Erreur inconnue'}`);
        }
    };

    const handleDelete = async (procedure: Procedure) => {
        const archived = procedure.nbVersionsArchivees ?? 0;
        const confirmed = window.confirm(
            `Supprimer définitivement la procédure ${procedure.reference} « ${procedure.titre} » ?\n\n` +
            `Le PDF en vigueur${archived > 0 ? ` et ${archived} version${archived > 1 ? 's' : ''} archivée${archived > 1 ? 's' : ''}` : ''} seront perdus. ` +
            'Pour simplement la masquer, utilisez plutôt le statut « Inactif ».'
        );
        if (!confirmed) return;

        setActionError(null);
        try {
            const response = await fetch(`/api/admin/procedures/${procedure.id}`, { method: 'DELETE' });

            if (!response.ok) {
                throw new Error(await readError(response, 'Erreur lors de la suppression'));
            }

            await fetchData();
        } catch (error) {
            console.error('Error deleting procedure:', error);
            setActionError(`${procedure.reference} : ${error instanceof Error ? error.message : 'Erreur inconnue'}`);
        }
    };

    // Spinner plein écran au premier chargement seulement : les rechargements après une action gardent le tableau affiché
    if (isLoading && procedures.length === 0 && categories.length === 0) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <Loader2 size={48} className="text-blue-600 animate-spin" />
            </div>
        );
    }

    const pdfInput = (
        <div>
            <label htmlFor="fichier" className="block text-sm font-medium text-gray-700 mb-2">
                Fichier PDF <span className="text-red-500">*</span>
            </label>
            <input type="file" id="fichier" accept={`${PDF_EXTENSIONS.join(',')},application/pdf`} disabled={isSaving}
                onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                className={`w-full px-4 py-2.5 text-sm text-gray-700 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none ${errors.fichier ? 'border-red-300 bg-red-50' : 'border-gray-300'}`}
            />
            <p className="mt-1 text-xs text-gray-500">PDF uniquement — {PDF_MAX_SIZE / (1024 * 1024)} Mo maximum</p>
            {errors.fichier && <p className="mt-1 text-sm text-red-600">{errors.fichier}</p>}
        </div>
    );

    const submitError = errors.submit && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-sm text-red-600">{errors.submit}</p>
        </div>
    );

    const modalFooter = (onCancel: () => void, onSubmit: (e: React.FormEvent) => void, label: string) => (
        <div className="px-6 py-4 border-t bg-gray-50 flex items-center justify-end gap-3">
            <button type="button" onClick={onCancel} disabled={isSaving}
                className="px-6 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors">
                Annuler
            </button>
            <button onClick={onSubmit} disabled={isSaving}
                className="px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2">
                {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                {label}
            </button>
        </div>
    );

    return (
        <div className="container mx-auto px-4 py-8">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-4xl font-bold text-gray-800 mb-4">Gestion des procédures</h1>
                    <p className="mt-1 text-xl text-gray-600">
                        {procedures.length} procédure{procedures.length > 1 ? 's' : ''} au total
                    </p>
                </div>
                <button
                    onClick={() => openModal()}
                    disabled={categories.length === 0}
                    title={categories.length === 0 ? 'Créez d\'abord une catégorie (en bas de page)' : undefined}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                    <Plus size={20} />
                    Ajouter une procédure
                </button>
            </div>

            {(loadError || actionError) && (
                <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start justify-between gap-4">
                    <div className="text-sm text-red-600">
                        {loadError && <p>Impossible de charger les procédures : {loadError}</p>}
                        {actionError && <p>{actionError}</p>}
                    </div>
                    {actionError && (
                        <button onClick={() => setActionError(null)} className="text-red-400 hover:text-red-600 transition-colors" aria-label="Fermer">
                            <X size={18} />
                        </button>
                    )}
                </div>
            )}

            <div className="bg-white rounded-lg shadow overflow-x-auto">
                <table className="w-full">
                    <thead className="bg-gray-50 border-b">
                        <tr>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Référence</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Titre</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Catégorie</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Version</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Mise à jour</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Statut</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Téléchargement</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                        {procedures.length === 0 ? (
                            <tr>
                                <td colSpan={8} className="px-6 py-12 text-center text-gray-500">
                                    {categories.length === 0
                                        ? 'Commencez par créer une catégorie (en bas de page), puis ajoutez vos procédures.'
                                        : 'Aucune procédure. Cliquez sur « Ajouter une procédure » pour commencer.'}
                                </td>
                            </tr>
                        ) : (
                            procedures.map((procedure) => (
                                <tr key={procedure.id} className="hover:bg-gray-50 transition-colors">
                                    <td className="px-4 py-4 font-mono text-sm font-semibold text-emerald-700 whitespace-nowrap">{procedure.reference}</td>
                                    <td className="px-4 py-4">
                                        <div className="font-medium text-gray-900">{procedure.titre}</div>
                                        {procedure.description && (
                                            <div className="text-sm text-gray-500 truncate max-w-xs">{procedure.description}</div>
                                        )}
                                    </td>
                                    <td className="px-4 py-4 text-sm text-gray-500">{procedure.categorieNom}</td>
                                    <td className="px-4 py-4 text-sm text-gray-700 whitespace-nowrap">
                                        v{procedure.version}
                                        {(procedure.nbVersionsArchivees ?? 0) > 0 && (
                                            <span className="ml-1 text-xs text-gray-400">(+{procedure.nbVersionsArchivees} archivée{(procedure.nbVersionsArchivees ?? 0) > 1 ? 's' : ''})</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-4 text-sm text-gray-500">
                                        <div>{formatDate(procedure.dateVersion)}</div>
                                        <div className="text-xs text-gray-400">{procedure.userVersion}</div>
                                    </td>
                                    <td className="px-4 py-4">
                                        <button
                                            onClick={() => updateProcedure(procedure, { isactif: !procedure.isactif })}
                                            title={!procedure.isactif ? 'Cliquer pour activer' : 'Cliquer pour désactiver'}
                                            className={`px-2 py-1 text-xs rounded-full ${!procedure.isactif ? 'bg-gray-100 text-gray-800' : 'bg-green-100 text-green-800'}`}
                                        >
                                            {!procedure.isactif ? 'Inactif' : 'Actif'}
                                        </button>
                                    </td>
                                    <td className="px-4 py-4">
                                        <button
                                            onClick={() => updateProcedure(procedure, { telechargementAutorise: !procedure.telechargementAutorise })}
                                            title={!procedure.telechargementAutorise ? 'Cliquer pour autoriser le téléchargement' : 'Cliquer pour bloquer le téléchargement'}
                                            className={`px-2 py-1 text-xs rounded-full ${!procedure.telechargementAutorise ? 'bg-gray-100 text-gray-800' : 'bg-green-100 text-green-800'}`}
                                        >
                                            {!procedure.telechargementAutorise ? 'Bloqué' : 'Autorisé'}
                                        </button>
                                    </td>
                                    <td className="px-4 py-4">
                                        <div className="flex items-center gap-1">
                                            <a
                                                href={`/api/admin/procedures/${procedure.id}/fichier`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-blue-600 hover:text-blue-800 p-1 hover:bg-blue-50 rounded transition-colors inline-flex"
                                                title="Ouvrir le PDF en vigueur"
                                            >
                                                <FileText size={18} />
                                            </a>
                                            <button
                                                onClick={() => openVersionModal(procedure)}
                                                className="text-emerald-600 hover:text-emerald-800 p-1 hover:bg-emerald-50 rounded transition-colors inline-flex"
                                                title="Publier une nouvelle version du PDF"
                                            >
                                                <Upload size={18} />
                                            </button>
                                            <button
                                                onClick={() => openHistoryModal(procedure)}
                                                className="text-gray-600 hover:text-gray-800 p-1 hover:bg-gray-100 rounded transition-colors inline-flex"
                                                title="Historique des versions"
                                            >
                                                <History size={18} />
                                            </button>
                                            <button
                                                onClick={() => openModal(procedure)}
                                                className="text-gray-600 hover:text-gray-800 p-1 hover:bg-gray-100 rounded transition-colors inline-flex"
                                                title="Modifier la référence, le titre, la description ou la catégorie"
                                            >
                                                <Pencil size={18} />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(procedure)}
                                                className="text-red-600 hover:text-red-800 p-1 hover:bg-red-50 rounded transition-colors inline-flex"
                                                title="Supprimer définitivement"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Création / modification */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
                        <div className="px-6 py-4 border-b flex items-center text-gray-700 justify-between bg-linear-to-r from-blue-50 to-white">
                            <h2 className="text-xl font-semibold">{editingProcedure ? `Modifier ${editingProcedure.reference}` : 'Nouvelle procédure'}</h2>
                            <button onClick={closeModal} className="text-gray-400 hover:text-gray-600 transition-colors" disabled={isSaving}>
                                <X size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6">
                            <div className="space-y-5">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div className="md:col-span-2">
                                        <label htmlFor="reference" className="block text-sm font-medium text-gray-700 mb-2">
                                            Référence <span className="text-red-500">*</span>
                                        </label>
                                        <input type="text" id="reference" value={formData.reference}
                                            onChange={(e) => setFormData({ ...formData, reference: e.target.value.toUpperCase() })}
                                            className={`${inputClass(!!errors.reference)} font-mono`}
                                            placeholder="Ex: PROC-RH-001"
                                        />
                                        {errors.reference && <p className="mt-1 text-sm text-red-600">{errors.reference}</p>}
                                    </div>
                                    <div>
                                        <label htmlFor="version" className="block text-sm font-medium text-gray-700 mb-2">
                                            Version {!editingProcedure && <span className="text-red-500">*</span>}
                                        </label>
                                        <input type="text" id="version" value={formData.version} disabled={!!editingProcedure}
                                            onChange={(e) => setFormData({ ...formData, version: e.target.value })}
                                            className={`${inputClass(!!errors.version)} disabled:bg-gray-100 disabled:text-gray-500`}
                                            title={editingProcedure ? 'Pour changer de version, utilisez « Nouvelle version »' : undefined}
                                        />
                                        {errors.version && <p className="mt-1 text-sm text-red-600">{errors.version}</p>}
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="titre" className="block text-sm font-medium text-gray-700 mb-2">
                                        Titre <span className="text-red-500">*</span>
                                    </label>
                                    <input type="text" id="titre" value={formData.titre}
                                        onChange={(e) => setFormData({ ...formData, titre: e.target.value })}
                                        className={inputClass(!!errors.titre)}
                                        placeholder="Ex: Demande de congés"
                                    />
                                    {errors.titre && <p className="mt-1 text-sm text-red-600">{errors.titre}</p>}
                                </div>

                                <div>
                                    <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
                                        Description
                                    </label>
                                    <textarea id="description" value={formData.description} rows={3}
                                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                        placeholder="Objet et périmètre de la procédure"
                                        className={inputClass(false)}
                                    />
                                </div>

                                <div>
                                    <label htmlFor="categorieId" className="block text-sm font-medium text-gray-700 mb-2">
                                        Catégorie <span className="text-red-500">*</span>
                                    </label>
                                    <select id="categorieId" value={formData.categorieId}
                                        onChange={(e) => setFormData({ ...formData, categorieId: e.target.value })}
                                        className={inputClass(!!errors.categorieId)}
                                    >
                                        <option value="">Sélectionner une catégorie</option>
                                        {categories.map((category) => (
                                            <option key={category.id} value={category.id}>{category.name}</option>
                                        ))}
                                    </select>
                                    {errors.categorieId && <p className="mt-1 text-sm text-red-600">{errors.categorieId}</p>}
                                </div>

                                {!editingProcedure && (
                                    <label className="flex items-center gap-2 text-sm text-gray-700">
                                        <input type="checkbox" checked={formData.telechargementAutorise}
                                            onChange={(e) => setFormData({ ...formData, telechargementAutorise: e.target.checked })}
                                        />
                                        Autoriser le téléchargement du PDF
                                    </label>
                                )}

                                <div>
                                    <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                                        Votre email <span className="text-red-500">*</span>
                                    </label>
                                    <input type="email" id="email" value={formData.email}
                                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                        className={inputClass(!!errors.email)}
                                        placeholder="prenom.nom@fidra.ci"
                                    />
                                    {editingProcedure && (
                                        <p className="mt-1 text-xs text-gray-500">Enregistré comme auteur de la modification</p>
                                    )}
                                    {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email}</p>}
                                </div>

                                {!editingProcedure && pdfInput}
                                {uploadProgress !== null && <ProgressBar percent={uploadProgress} />}
                                {submitError}
                            </div>
                        </form>

                        {modalFooter(closeModal, handleSubmit, editingProcedure ? 'Enregistrer' : 'Créer')}
                    </div>
                </div>
            )}

            {/* Nouvelle version */}
            {versionProcedure && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full max-h-[90vh] overflow-hidden flex flex-col">
                        <div className="px-6 py-4 border-b flex items-center text-gray-700 justify-between bg-linear-to-r from-blue-50 to-white">
                            <div>
                                <h2 className="text-xl font-semibold">Nouvelle version</h2>
                                <p className="text-sm text-gray-500">
                                    {versionProcedure.reference} — version en vigueur : v{versionProcedure.version}
                                </p>
                            </div>
                            <button onClick={closeVersionModal} className="text-gray-400 hover:text-gray-600 transition-colors" disabled={isSaving}>
                                <X size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleVersionSubmit} className="flex-1 overflow-y-auto p-6">
                            <div className="space-y-5">
                                <p className="text-sm text-gray-600">
                                    Le PDF actuel (v{versionProcedure.version}) sera archivé et restera consultable dans l&apos;historique.
                                </p>

                                <div>
                                    <label htmlFor="newVersion" className="block text-sm font-medium text-gray-700 mb-2">
                                        Nouvelle version <span className="text-red-500">*</span>
                                    </label>
                                    <input type="text" id="newVersion" value={versionForm.version}
                                        onChange={(e) => setVersionForm({ ...versionForm, version: e.target.value })}
                                        className={inputClass(!!errors.version)}
                                    />
                                    {errors.version && <p className="mt-1 text-sm text-red-600">{errors.version}</p>}
                                </div>

                                <div>
                                    <label htmlFor="versionEmail" className="block text-sm font-medium text-gray-700 mb-2">
                                        Votre email <span className="text-red-500">*</span>
                                    </label>
                                    <input type="email" id="versionEmail" value={versionForm.email}
                                        onChange={(e) => setVersionForm({ ...versionForm, email: e.target.value })}
                                        className={inputClass(!!errors.email)}
                                        placeholder="prenom.nom@fidra.ci"
                                    />
                                    {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email}</p>}
                                </div>

                                {pdfInput}
                                {uploadProgress !== null && <ProgressBar percent={uploadProgress} />}
                                {submitError}
                            </div>
                        </form>

                        {modalFooter(closeVersionModal, handleVersionSubmit, 'Publier')}
                    </div>
                </div>
            )}

            {/* Historique */}
            {historyProcedure && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setHistoryProcedure(null)}>
                    <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[85vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
                        <div className="px-6 py-4 border-b flex items-center text-gray-700 justify-between bg-linear-to-r from-blue-50 to-white">
                            <div>
                                <h2 className="text-xl font-semibold">Historique des versions</h2>
                                <p className="text-sm text-gray-500">{historyProcedure.reference} — {historyProcedure.titre}</p>
                            </div>
                            <button onClick={() => setHistoryProcedure(null)} className="text-gray-400 hover:text-gray-600 transition-colors">
                                <X size={24} />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-6">
                            {isHistoryLoading ? (
                                <div className="flex items-center justify-center py-12">
                                    <Loader2 size={32} className="text-blue-600 animate-spin" />
                                </div>
                            ) : historyError ? (
                                <p className="text-sm text-red-600">{historyError}</p>
                            ) : (
                                <table className="w-full">
                                    <thead className="bg-gray-50 border-b">
                                        <tr>
                                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Version</th>
                                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Publiée le</th>
                                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Par</th>
                                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Remplacée le</th>
                                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">PDF</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                        <tr className="bg-emerald-50/50">
                                            <td className="px-4 py-2 text-sm font-semibold text-gray-900">
                                                v{historyProcedure.version}
                                                <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-green-100 text-green-800">en vigueur</span>
                                            </td>
                                            <td className="px-4 py-2 text-sm text-gray-500">{formatDate(historyProcedure.dateVersion)}</td>
                                            <td className="px-4 py-2 text-sm text-gray-500">{historyProcedure.userVersion}</td>
                                            <td className="px-4 py-2 text-sm text-gray-400">—</td>
                                            <td className="px-4 py-2">
                                                <a href={`/api/admin/procedures/${historyProcedure.id}/fichier`} target="_blank" rel="noopener noreferrer"
                                                    className="text-blue-600 hover:text-blue-800 inline-flex" title="Ouvrir">
                                                    <FileText size={18} />
                                                </a>
                                            </td>
                                        </tr>
                                        {versions.map((version) => (
                                            <tr key={version.id}>
                                                <td className="px-4 py-2 text-sm text-gray-900">v{version.version}</td>
                                                <td className="px-4 py-2 text-sm text-gray-500">{formatDate(version.dateVersion)}</td>
                                                <td className="px-4 py-2 text-sm text-gray-500">{version.userVersion}</td>
                                                <td className="px-4 py-2 text-sm text-gray-500">{formatDate(version.dateArchive)}</td>
                                                <td className="px-4 py-2">
                                                    <a href={`/api/admin/procedures/${historyProcedure.id}/fichier?versionId=${version.id}`} target="_blank" rel="noopener noreferrer"
                                                        className="text-blue-600 hover:text-blue-800 inline-flex" title="Ouvrir">
                                                        <FileText size={18} />
                                                    </a>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                            {!isHistoryLoading && !historyError && versions.length === 0 && (
                                <p className="text-center text-sm text-gray-500 mt-6">Aucune version antérieure.</p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminProceduresComponent;
