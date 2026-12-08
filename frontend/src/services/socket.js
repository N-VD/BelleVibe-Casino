import { io } from "socket.io-client";

// Pas d'URL : même origine que la page, le serveur Vite redirige /socket.io vers le backend
let socket = null;

/**
 * Initialise et retourne la connexion Socket.io unique.
 */
export function connecterSocket() {
    if (!socket) {
        socket = io({
            autoConnect: true,
            // Lu à chaque (re)connexion : le serveur en déduit le rôle (pas de token = spectateur invité)
            auth: (envoyer) => envoyer({ token: localStorage.getItem("token") }),
        });
    }
    return socket;
}

export function creerSocketApercu() {
	return io({
		autoConnect: false,
		forceNew: true,
	});
}

/**
 * Ferme proprement la connexion Socket.io.
 */
export function deconnecterSocket() {
    if (socket) {
        socket.disconnect();
        socket = null;
    }
}