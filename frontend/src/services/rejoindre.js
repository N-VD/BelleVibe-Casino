import { API_URL } from "../Pages/reglesBlackjack/outils.js";
//fonction pour rejoindre une partie
export async function rejoindrePartie({
    salonId,
    salon,
    socket,
    setSalon,
    setRole,
    setMessage,
    setChargement,
}) {
    if (!salonId) return;
    const siegesOccupes = new Set((salon?.players ?? []).map((player) => player.seat_index));
    let seatIndex = -1;
    for (let i = 0; i < 6; i++) {
        if (!siegesOccupes.has(i)) {
            seatIndex = i;
            break;
        }
    }
    if (seatIndex < 0) {
        setMessage("Aucune place disponible à cette table.");
        return;
    }

    setMessage("");
    setChargement(true);
    try {
        const token = localStorage.getItem("token");
        if (!token) {
            setMessage("Connectez-vous pour rejoindre la partie.");
            return;
        }
        const response = await fetch(`${API_URL}/addPlayer`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ salonId, seat_index: seatIndex }),
        });
        const donnees = await response.json();
        if (!response.ok) {
            setMessage(donnees.message || "Impossible de rejoindre la partie.");
            return;
        }
        if (donnees?.salon) setSalon(donnees.salon);

        socket.emit("join", salonId, (reponse) => {
            if (reponse?.error) setMessage(reponse.error);
            if (reponse?.role) setRole(reponse.role);
            if (reponse?.salon) setSalon(reponse.salon);
        });
    } catch {
        setMessage("Impossible de joindre le serveur. Réessayez plus tard.");
    } finally {
        setChargement(false);
    }
}