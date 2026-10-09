'use client'
import React, { useState } from 'react'
import AdminProceduresComponent from '@/app/component/admin/procedures'
import AdminCategoriesComponent from '@/app/component/admin/categories'
import { Procedure, ProcedureCategorie } from '@/types/procedure'
import { SquareArrowLeft } from 'lucide-react'
import { useRouter } from 'next/navigation';


const ProceduresAdminPage: React.FC = () => {
    const router = useRouter();
    const [procedures, setProcedures] = useState<Procedure[]>([]);
    const [categories, setCategories] = useState<ProcedureCategorie[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const fetchData = async () => {
        try {
            setIsLoading(true);
            setLoadError(null);

            const [proceduresRes, categoriesRes] = await Promise.all([
                fetch('/api/admin/procedures'),
                fetch('/api/admin/procedures/categories'),
            ]);
            const proceduresData = await proceduresRes.json();
            const categoriesData = await categoriesRes.json();

            if (!proceduresRes.ok || !categoriesRes.ok) {
                throw new Error(proceduresData.error || categoriesData.error || 'Erreur de chargement');
            }

            setProcedures(proceduresData.procedures || []);
            setCategories(categoriesData.categories || []);
        } catch (error) {
            console.error('Error fetching procedures:', error);
            setLoadError(error instanceof Error ? error.message : 'Erreur inconnue');
        } finally {
            setIsLoading(false);
        }
    };

    React.useEffect(() => {
        fetchData();
    }, []);

    return (
        <div className="min-h-screen bg-linear-to-br from-blue-50 to-indigo-100">

            <div className="container mx-auto px-4 py-8 gap-5">
                <button onClick={() => router.push('/procedures')} className={`rounded transition-colors bg-blue-500 text-white`} aria-label="Retour à l'espace procédures">
                    <SquareArrowLeft />
                </button>
                <AdminProceduresComponent procedures={procedures} categories={categories} isLoading={isLoading} loadError={loadError} fetchData={fetchData} />
                <AdminCategoriesComponent
                    categories={categories}
                    fetchCategories={fetchData}
                    isLoading={isLoading}
                    apiBase="/api/admin/procedures/categories"
                    itemLabel="procédures"
                    entityLabel="direction"
                    allowEdit
                />
            </div>
        </div>
    )
}

export default ProceduresAdminPage
