// Erreur métier portant le statut HTTP à renvoyer : permet d'interrompre un traitement
// (ex. une transaction) et de répondre proprement depuis un seul catch.
export class HttpError extends Error {
    constructor(public status: number, message: string) {
        super(message);
    }
}

// Code d'erreur MySQL (ER_DUP_ENTRY, ER_NO_REFERENCED_ROW_2…) ou undefined
export function mysqlErrorCode(error: unknown): string | undefined {
    return typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : undefined;
}
