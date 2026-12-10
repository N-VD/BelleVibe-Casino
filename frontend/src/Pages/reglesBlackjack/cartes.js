import { COULEURS, RANGS } from "./constantes.js";

export function lireUtilisateur() {
	try {
		const token = localStorage.getItem("token");
		const encoded = token?.split(".")[1]?.replace(/-/g, "+").replace(/_/g, "/");
		if (!encoded) return {};
		const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
		return JSON.parse(new TextDecoder().decode(bytes));
	} catch {
		return {};
	}
}

export function valeurCarte(rang) {
	if (rang === "A") return 11;
	if (["J", "Q", "K"].includes(rang)) return 10;
	return Number(rang);
}

export function totalMain(cartes) {
    if (!Array.isArray(cartes)) return 0;
    
    let total = 0;
    let as = 0;
    
    for (const carte of cartes) {
        // Sécurité : si la carte ou son rang est manquant, on l'ignore
        if (!carte || !carte.rang) continue; 

        total += valeurCarte(carte.rang);
        if (carte.rang === "A") as++;
    }
    
    while (total > 21 && as > 0) {
        total -= 10;
        as--;
    }
    
    return total;
}

export function idSalon(salon) {
	return salon?.salonId ?? salon?._id;
}