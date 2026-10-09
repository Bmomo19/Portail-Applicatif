import fs from 'fs';
import { randomUUID } from 'crypto';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { ReadableStream as NodeReadableStream } from 'stream/web';
import busboy from 'busboy';
import { NextRequest, NextResponse } from 'next/server';
import { removeStoredFile, resolveStoredPath } from '@/lib/fileStorage';
import { getExtension } from '@/utils/file';

export interface UploadOptions {
    fieldName: string;    // nom du champ fichier dans le formulaire
    extensions: string[]; // extensions acceptées, ex. ['.pdf']
    maxSize: number;      // taille maximale en octets
    dir: string;          // répertoire de stockage
}

export interface ReceivedUpload {
    fields: Record<string, string>;
    originalName: string | null; // nom du fichier envoyé par le client
    fileName: string | null;     // nom du fichier écrit dans `dir` (null si format refusé)
    tooLarge: boolean;
}

export function formatSize(bytes: number): string {
    return `${bytes / (1024 * 1024)} Mo`;
}

// Contrôles préalables, avant de lire le corps : renvoie une réponse d'erreur ou null
export function checkMultipartRequest(request: NextRequest, maxSize: number, label = 'Le fichier'): NextResponse | null {
    if (!request.headers.get('content-type')?.startsWith('multipart/form-data') || !request.body) {
        return NextResponse.json({ error: 'Formulaire multipart attendu' }, { status: 400 });
    }

    // Refus immédiat d'un envoi manifestement trop gros (marge pour les champs texte)
    const contentLength = Number(request.headers.get('content-length') || 0);
    if (contentLength > maxSize + 1024 * 1024) {
        return NextResponse.json(
            { error: `${label} dépasse la taille maximale autorisée (${formatSize(maxSize)})` },
            { status: 413 }
        );
    }

    return null;
}

// Lit le corps multipart au fil de l'eau : le fichier est écrit directement sur disque
// au lieu d'être chargé en mémoire (request.formData() bufferise tout le fichier).
export async function receiveFileUpload(request: NextRequest, options: UploadOptions): Promise<ReceivedUpload> {
    const upload: ReceivedUpload = { fields: {}, originalName: null, fileName: null, tooLarge: false };
    let fileWrite: Promise<void> = Promise.resolve();

    await fs.promises.mkdir(options.dir, { recursive: true });

    try {
        await new Promise<void>((resolve, reject) => {
            const parser = busboy({
                headers: Object.fromEntries(request.headers),
                limits: { fileSize: options.maxSize, files: 1, fields: 20, fieldSize: 64 * 1024 },
            });

            parser.on('field', (name, value) => {
                upload.fields[name] = value;
            });

            parser.on('file', (name, file, info) => {
                if (name !== options.fieldName || upload.originalName !== null) {
                    file.resume();
                    return;
                }

                upload.originalName = info.filename;
                const ext = getExtension(info.filename);
                if (!options.extensions.includes(ext)) {
                    file.resume();
                    return;
                }

                upload.fileName = `${Date.now()}-${randomUUID()}${ext}`;
                file.on('limit', () => {
                    upload.tooLarge = true;
                });
                fileWrite = pipeline(file, fs.createWriteStream(resolveStoredPath(options.dir, upload.fileName)));
                // L'erreur éventuelle est relevée par le `await fileWrite` plus bas
                fileWrite.catch(() => {});
            });

            parser.on('close', resolve);
            parser.on('error', reject);

            const body = Readable.fromWeb(request.body as NodeReadableStream);
            body.on('error', reject); // client qui interrompt l'envoi
            body.pipe(parser);
        });

        await fileWrite;
        return upload;
    } catch (error) {
        await fileWrite.catch(() => {});
        if (upload.fileName) await removeStoredFile(options.dir, upload.fileName);
        throw error;
    }
}
