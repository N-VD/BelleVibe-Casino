// Le serveur Vite redirige /api vers le backend (voir vite.config.js)
export const API_URL = "/api";
export const COULEURS = ["pique", "coeur", "carreau", "trefle"];
export const RANGS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const SYMBOLES = { pique: "♠", coeur: "♥", carreau: "♦", trefle: "♣" };
export const SIEGE_INACTIF = 6;
export const PAS_DISTRIBUTION = 0.22;
export const DUREE_DISTRIBUTION = 0.45;
export const DUREE_RETOURNEMENT = 0.6;