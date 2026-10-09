// Aides HTTP côté client, partagées par les écrans d'administration

// Extrait le message d'erreur d'une réponse API ({ error }), sinon renvoie `fallback`
export async function readError(response: Response, fallback: string): Promise<string> {
    const data = await response.json().catch(() => ({}));
    return data.error || fallback;
}

// fetch() ne donne pas accès à la progression de l'envoi : on passe par XMLHttpRequest.
// Rejette avec le message d'erreur renvoyé par l'API ({ error }) si la réponse n'est pas 2xx.
export function uploadWithProgress(url: string, body: FormData, onProgress: (percent: number) => void): Promise<void> {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', url);
        xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) onProgress(Math.round((e.loaded * 100) / e.total));
        };
        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                resolve();
                return;
            }
            let message = `Erreur ${xhr.status} lors de l'envoi`;
            try {
                message = JSON.parse(xhr.responseText).error || message;
            } catch {
                // Réponse non JSON : on garde le message générique
            }
            reject(new Error(message));
        };
        xhr.onerror = () => reject(new Error('Erreur réseau pendant l\'envoi du fichier'));
        xhr.send(body);
    });
}
