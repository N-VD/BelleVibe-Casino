import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { connecterSocket } from "../services/socket.js";
import { notifierSoldeMisAJour } from "../services/solde.js";
import "./Blackjack.css";
import Chat from "./Chat.jsx";
import { API_URL, lireUtilisateur, totalMain } from "./reglesBlackjack/outils.js";
import { rejoindrePartie } from "../services/rejoindre.js"
import { useImagesRecues } from "../services/useImagesRecues.js";

const FPS_ENVOI = 10;
const QUALITE_JPEG = 0.7;

/** Entrée : message d'erreur de getUserMedia; sortie : texte lisible pour le dealer. */
function messageErreurCamera(erreur) {
	if (erreur?.name === "NotAllowedError") return "Accès à la caméra refusé. Autorisez-la dans le navigateur.";
	if (erreur?.name === "NotFoundError") return "Aucune caméra détectée.";
	if (erreur?.name === "NotReadableError") return "La caméra est déjà utilisée par un autre programme.";
	return "Impossible d'ouvrir la caméra.";
}

/**
 * Entrées : actif (ce client filme), socket, ref du <video> d'aperçu, setter du statut et ref du type de table
 * ("fonce" ou "creme"); sortie : aucune.
 * Filme la webcam du dealer et envoie une image JPEG au backend FPS_ENVOI fois par seconde, avec le type de table.
 */
function useCaptureCamera(actif, socket, videoRef, setStatut, typeTableRef) {
	useEffect(() => {
		if (!actif || !socket) return undefined;
		// getUserMedia n'existe que sur localhost ou en HTTPS
		if (!navigator.mediaDevices?.getUserMedia) {
			setStatut({ type: "erreur", texte: "La caméra exige localhost ou HTTPS." });
			return undefined;
		}

		let flux = null;
		let minuterie = null;
		let annule = false; // le composant peut être démonté avant que la caméra réponde
		let enCours = false;
		const canvas = document.createElement("canvas");

		(async () => {
			try {
				setStatut({ type: "info", texte: "Ouverture de la caméra..." });
				flux = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
				if (annule) return flux.getTracks().forEach((piste) => piste.stop());

				const video = videoRef.current;
				video.srcObject = flux;
				await video.play();
				canvas.width = video.videoWidth;
				canvas.height = video.videoHeight;
				setStatut({ type: "succes", texte: "Caméra en direct" });

				minuterie = window.setInterval(() => {
					if (enCours || !socket.connected) return; // l'image précédente n'est pas encore partie : on saute
					enCours = true;
					canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
					canvas.toBlob(async (blob) => {
						if (blob && !annule) socket.emit("frame", { image: await blob.arrayBuffer(), table: typeTableRef.current });
						enCours = false;
					}, "image/jpeg", QUALITE_JPEG);
				}, 1000 / FPS_ENVOI);
			} catch (erreur) {
				if (!annule) setStatut({ type: "erreur", texte: messageErreurCamera(erreur) });
			}
		})();

		return () => {
			annule = true;
			window.clearInterval(minuterie);
			flux?.getTracks().forEach((piste) => piste.stop()); // éteint la webcam (et sa lumière)
		};
	}, [actif, socket, videoRef, setStatut, typeTableRef]);
}

function texteStatutManche(statut) {
	return ({
		waiting: "En attente des mises et des cartes initiales",
		playing: "Manche en cours",
		settling: "Règlement en cours",
		finished: "Manche terminée",
		reinitialising : "Réinitialisation des cartes",
	})[statut] ?? "État de la manche indisponible";
}

function texteStatutJoueur(statut) {
	return ({
		waiting: "En attente des cartes...",
		playing: "En jeu",
		stand: "Reste",
		bust: "Dépassé 21",
		blackjack: "Blackjack naturel",
		finished: "Manche réglée",
	})[statut] ?? "En attente";
}

function texteResultat(resultat) {
	return ({
		gagne: "Gagné",
		perdu: "Perdu",
		egalite: "Égalité",
		blackjack: "Blackjack",
	})[resultat] ?? null;
}

function CartesDetectees({ cartes }) {
	if (!cartes?.length) return <p className="bj-cartes-attente">En attente des cartes détectées...</p>;

	return (
		<div className="bj-cartes-detectees" aria-label="Cartes détectées">
			{cartes.map((carte, index) => (
				<span className="bj-carte-detectee" key={`${index}-${carte.rang}`}>
					{carte.rang}
				</span>
			))}
		</div>
	);
}

function TableauPartie({ salon, idCompte, compact = false, onCancel, estCroupier = false, titreStatut, chargement = false }) {
	const joueurs = [...(salon?.players ?? [])].sort((a, b) => a.seat_index - b.seat_index);

	return (
		<section aria-label="État de la manche">
			<div className="bj-partie-entete">
				<h2 className={`mb-2 title ${compact ? "is-5" : "is-4"} has-text-white`}>{titreStatut ?? "État de la manche indisponible"}</h2>
				{estCroupier && ["waiting", "playing"].includes(salon?.status) && (
					<button className="button mb-2" onClick={onCancel} disabled={chargement}>
						Annuler la manche
					</button>
				)}
			</div>

			<article className="bj-main-live bj-main-croupier">
				<div className="is-flex is-align-items-center is-justify-content-space-between is-flex-wrap-wrap">
					<h3 className="title is-5 mb-0">Croupier</h3>
					<CartesDetectees cartes={salon?.dealer_hand} />
				</div>
				<p>Total détecté : {totalMain(salon?.dealer_hand)}</p>
			</article>

			<div className="bj-joueurs-live">
				{joueurs.map((joueur) => {
					const estMoi = idCompte != null && String(joueur.id_compte) === String(idCompte);
					const estActif = salon?.status === "playing" && joueur.isTurn;
					const mains = Array.isArray(joueur.hands) ? joueur.hands : [];
					const nom = joueur.nom ?? (estMoi ? lireUtilisateur()?.nom : null);

					return (
						<article
							className={`bj-main-live ${estActif ? "is-active" : ""}`}
							key={joueur.seat_index}
							aria-label={`Joueur au siège ${joueur.seat_index + 1}`}
						>
							<div className="is-flex is-align-items-center is-justify-content-space-between is-flex-wrap-wrap" style={{ gap: "0.5rem" }}>
								<div className="is-flex is-align-items-center" style={{ gap: "0.5rem" }}>
									<h3 className="title is-5 mb-0">
										Siège {joueur.seat_index + 1}{nom ? ` · ${nom}` : ""}{estMoi ? " (Vous)" : ""}
									</h3>
									{estActif && <span className="tag is-warning">À vous de jouer</span>}
								</div>
								<p className={`mb-0 ${joueur.status === "waiting" ? "is-italic" : ""}`}>
									{texteStatutJoueur(joueur.status)}
								</p>
							</div>
							<p>Mise : {Number(joueur.bet ?? 0).toFixed(2)} $</p>
							{joueur.pendingAction && (
								<p className="has-text-warning">
									{joueur.pendingAction === "double"
										? "En attente de la carte du double devant la caméra."
										: "En attente de la carte demandée devant la caméra."}
								</p>
							)}
							{mains.map((main, index) => {
								const resultat = texteResultat(main.resultat ?? joueur.resultats?.[index]);
								return (
									<div className="bj-main-live-cartes" key={`main-${index}`}>
										<CartesDetectees cartes={main.cartes} />
										<p>
											Total : {totalMain(main.cartes)}
										</p>
										{resultat && <span className={`tag is-medium ${resultat === "Gagné" || resultat === "Blackjack" ? "is-success" : resultat === "Égalité" ? "is-light" : "is-danger"}`}>
											{resultat}
											{Number(main.gain) > 0 && ` · Retour : ${Number(main.gain).toFixed(2)} $`}
										</span>}
									</div>
								);
							})}
						</article>
					);
				})}
			</div>
		</section>
	);
}

/** Entrée : aucune (l'id du salon vient de l'URL); sortie : le JSX de la table filmée. */
function BlackjackCamera() {
	const { id: salonId } = useParams();
	const navigate = useNavigate();
	// Rôle décidé par le serveur au "join" : "dealer" (créateur du salon, il filme), "joueur" ou "spectateur"
	const [role, setRole] = useState(null);
	const filme = role === "dealer";
	const [socket] = useState(connecterSocket);
	const [salon, setSalon] = useState(null); // état de la table : reçu au "join", puis à chaque "game:update"
	const [message, setMessage] = useState("");
	const [chargement, setChargement] = useState(false);
	const [statutCamera, setStatutCamera] = useState(null);
	const [montantMise, setMontantMise] = useState("");
	const [solde, setSolde] = useState(null);
	const titreStatut = salon
		? (salon.players ?? []).length === 0
			? "En attente de joueurs..."
			: texteStatutManche(salon.status)
		: "État de la manche indisponible";
	const revisionSolde = useRef(0);
	const videoRef = useRef(null);
	// Couleur de la table filmée : le service Python ne détecte pas les cartes de la même façon sur une table crème
	const [typeTable, setTypeTable] = useState("fonce");
	const typeTableRef = useRef(typeTable); // lu à chaque image, sans redémarrer la caméra
	const [maintenant, setMaintenant] = useState(Date.now);

	const mancheFinie = salon?.status === "finished";
	const aToken = Boolean(localStorage.getItem("token"));
	const miseMoi = salon?.players?.find((player) => String(player.id_compte) === String(lireUtilisateur()?.id))?.bet;

	useEffect(() => {
		socket.connect(); // reconnecte le même socket si le composant est remonté (StrictMode)
		return () => socket.disconnect();
	}, [socket]);


	// Rejoindre la room Socket.IO du salon (et la rejoindre de nouveau après une reconnexion)
	useEffect(() => {
		const rejoindre = () => socket.emit("join", salonId, (reponse) => {
			setMessage(reponse?.error ?? "");
			if (reponse?.role) setRole(reponse.role);
			if (reponse?.salon) setSalon(reponse.salon);
		});
		const surMiseAJour = ({ salon: salonMaj } = {}) => {
			if (salonMaj) setSalon(salonMaj);
		};
		// Le dealer a fermé le salon : retour au lobby
		const surFermeture = () => navigate("/", { replace: true, state: { message: "Ce salon a été fermé." } });
		rejoindre();
		socket.on("connect", rejoindre);
		socket.on("game:update", surMiseAJour);
		socket.on("salon:closed", surFermeture);
		return () => {
			socket.off("connect", rejoindre);
			socket.off("game:update", surMiseAJour);
			socket.off("salon:closed", surFermeture);
		};
	}, [socket, salonId, navigate]);

	useEffect(() => {
		if (role !== "joueur") return undefined;
		const token = localStorage.getItem("token");
		if (!token) return undefined;

		const controleur = new AbortController();
		let annule = false;
		const revisionAuChargement = revisionSolde.current;
		fetch(`${API_URL}/solde`, {
			signal: controleur.signal,
			headers: { Authorization: `Bearer ${token}` },
		})
			.then(async (response) => {
				const donnees = await response.json();
				if (!response.ok) throw new Error(donnees.message || "Impossible de charger votre solde.");
				if (typeof donnees.solde !== "number") throw new Error("Le solde reçu est invalide.");
				if (!annule && revisionSolde.current === revisionAuChargement) {
					setSolde(donnees.solde);
					notifierSoldeMisAJour(donnees.solde);
				}
			})
			.catch((erreur) => {
				if (!annule && !controleur.signal.aborted) {
					setMessage(erreur.message || "Impossible de charger votre solde.");
				}
			});

		return () => {
			annule = true;
			controleur.abort();
		};
	}, [role, salonId, mancheFinie, miseMoi]); // recharge le solde après la fin ou l'annulation d'une manche

	useEffect(() => {
		if (salon?.status !== "waiting" || !salon?.debut_manche) return undefined;
		const minuterie = window.setInterval(() => setMaintenant(Date.now()), 250);
		return () => window.clearInterval(minuterie);
	}, [salon?.status, salon?.debut_manche]);
	const secondesAvantManche = salon?.status === "waiting" && salon?.debut_manche
		? Math.max(0, Math.ceil((new Date(salon.debut_manche) - maintenant) / 1000))
		: null;

	const moi = salon?.players?.find((player) => String(player.id_compte) === String(lireUtilisateur()?.id));
	const maMain = moi?.hands?.[0];
	const peutAgir = role === "joueur"
		&& salon?.status === "playing"
		&& moi?.isTurn
		&& moi?.status === "playing"
		&& !moi?.pendingAction;
	const peutDoubler = peutAgir
		&& maMain?.cartes?.length === 2
		&& solde !== null
		&& solde >= Number(maMain.mise ?? moi.bet);

	/** Entrée : nom de l'événement; sortie : Promise de la réponse du serveur (erreur si pas de réponse en 5 s). */
	function demander(evenement, ...donnees) {
		return new Promise((resoudre) => {
			socket.timeout(5000).emit(evenement, ...donnees, (erreur, reponse) => {
				resoudre(erreur ? { error: "Le serveur ne répond pas." } : reponse);
			});
		});
	}

	/** Entrée : aucune; sortie : Promise résolue après le départ (un joueur perd sa place et sa main). */
	async function quitterTable() {
		if (role === "joueur") {
			const mainEnJeu = salon?.status === "playing" || Number(moi?.bet) > 0 || moi?.hands?.some((main) => main.cartes?.length > 0);
			if (mainEnJeu && !window.confirm("Votre main sera perdue et votre place libérée. Quitter quand même ?")) return;
			setChargement(true);
			const reponse = await demander("leave");
			setChargement(false);
			if (reponse?.error) return setMessage(reponse.error);
		}
		navigate("/");
	}

	/** Entrée : aucune; sortie : Promise résolue après la fermeture du salon par son dealer. */
	async function fermerSalon() {
		if (!window.confirm("Voulez-vous fermer ce salon ? Tout le monde sera renvoyé au lobby.")) return;
		setChargement(true);
		const reponse = await demander("salon:close");
		setChargement(false);
		if (reponse?.error) return setMessage(reponse.error);
		navigate("/", { replace: true, state: { message: "Ce salon a été fermé." } });
	}

	async function annulerManche() {
		if (!window.confirm("Annuler la manche ? Toutes les mises seront remboursées.")) return;
		const token = localStorage.getItem("token");
		if (!token) return setMessage("Vous devez être connecté pour annuler la manche.");

		setChargement(true);
		try {
			const response = await fetch(`${API_URL}/annulerManche`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${token}`,
				},
				body: JSON.stringify({ salonId }),
			});
			const donnees = await response.json();
			if (!response.ok) throw new Error(donnees.message || "Impossible d’annuler la manche.");
			if (donnees.salon) setSalon(donnees.salon);
			setMessage(donnees.message || "");
		} catch (erreur) {
			setMessage(erreur.message || "Impossible d’annuler la manche.");
		} finally {
			setChargement(false);
		}
	}

	async function miser(evenement) {
		evenement.preventDefault();
		const mise = Number(montantMise);
		if (!Number.isFinite(mise) || mise <= 0) return setMessage("Entrez une mise plus grande que 0.");
		setChargement(true);
		const reponse = await demander("game:miser", { mise });
		setChargement(false);
		if (reponse?.error) return setMessage(reponse.error);
		if (typeof reponse?.solde === "number") {
			revisionSolde.current++;
			setSolde(reponse.solde);
			notifierSoldeMisAJour(reponse.solde);
		}
		setMontantMise("");
	}

	async function actionJoueur(action) {
		if (!peutAgir || !["hit", "stand", "double"].includes(action)) return;
		setMessage("");
		setChargement(true);
		try {
			const token = localStorage.getItem("token");
			const response = await fetch(`${API_URL}/gameStatus`, {
				method: "PATCH",
				headers: {
					"Content-Type": "application/json",
					...(token ? { Authorization: `Bearer ${token}` } : {}),
				},
				body: JSON.stringify({ salonId, action }),
			});
			const donnees = await response.json();
			if (!response.ok) throw new Error(donnees.message || "L’action n’a pas pu être appliquée.");
			if (!donnees.gameStatus) throw new Error("Le serveur n’a pas retourné l’état de la manche.");

			setSalon((salonPrecedent) => ({ ...salonPrecedent, ...donnees.gameStatus }));
			if (typeof donnees.solde === "number") {
				revisionSolde.current++;
				setSolde(donnees.solde);
				notifierSoldeMisAJour(donnees.solde);
			}
		} catch (erreur) {
			setMessage(erreur.message || "Impossible de joindre le serveur. Réessayez.");
		} finally {
			setChargement(false);
		}
	}

	/** Entrée : "fonce" ou "creme"; sortie : aucune. Les prochaines images partent avec ce type de table. */
	function choisirTypeTable(type) {
		typeTableRef.current = type;
		setTypeTable(type);
	}

	useCaptureCamera(filme, socket, videoRef, setStatutCamera, typeTableRef);
	const { image } = useImagesRecues(role !== null && !filme, socket); // en attendant le rôle : rien

	// Simple compte à rebours pour le message d'erreur
	useEffect(() => {
		if (!message) return;

		const timer = setTimeout(() => setMessage(""), 2000);

		return () => clearTimeout(timer);
	}, [message]);

	return (
		<section className="section" style={{
			backgroundImage: "linear-gradient(rgba(15, 23, 42, 0.45), rgba(15, 23, 42, 0.45)), url('/background.jpg')",
			backgroundSize: "cover",
			backgroundPosition: "center",
			backgroundRepeat: "no-repeat",
			minHeight: "calc(100vh - 4rem)",
		}}>
			{role !== "dealer" &&
				<div className="container">
					<div className="level is-mobile mb-4">
						<div className="level-left"><div className="level-item">
							<button
								className="button is-warning"
								style={{ fontSize: "0.85rem", height: "2.5em", padding: "0 0.9em", marginRight: "0.5em" }}
								onClick={quitterTable}
								disabled={chargement}
							>
								<span>{role === "joueur" ? "Quitter la table" : "Retour aux salons"}</span>
							</button>
						</div></div>
					</div>

					<div className="columns bj-camera-columns">
						<div className="column">
							<div className="bj-table">
								<h1 className="title has-text-centered">Salon {salonId.slice(-6)}</h1>
								<p className="subtitle is-6 has-text-centered">{filme ? "Vous filmez cette table" : "Table réelle en direct"}</p>

								<div className="bj-live-layout" role="group" aria-label="Caméra et état de la manche">
									<aside className="bj-live-state">
										<TableauPartie salon={salon} idCompte={lireUtilisateur()?.id} compact onCancel={annulerManche} estCroupier={role === "dealer"} titreStatut={titreStatut} chargement={chargement} />
									</aside>
									<div className="bj-camera-zone">
										<div className="bj-camera">
											{filme
												? <video ref={videoRef} muted playsInline aria-label="Aperçu de votre caméra" />
												: image
													? <img src={image} alt="Caméra de la table" />
													: <p className="bj-camera-attente">En attente de la caméra du dealer...</p>}
										</div>
										{role === "spectateur" && !aToken && (
											<>
												<strong className="mt-2">Vous êtes présentement spectateur, connecter-vous pour rejoindre</strong>
											</>
										)}
										{aToken && role === "spectateur" && (salon?.status === "waiting" || salon?.status === "finished") && (
											<>
												<strong className="mt-2">Vous êtes présentement spectateur</strong>
												<div className="has-text-centered mt-2">
													<button
														type="button"
														className="button is-warning"
														onClick={() => rejoindrePartie({
															salonId,
															salon,
															socket,
															setSalon,
															setRole,
															setMessage,
															setChargement,
														})}
														disabled={chargement}
													>
														Rejoindre la partie
													</button>
												</div>
											</>
										)}

										{secondesAvantManche !== null && <p className="has-text-centered mt-4">
											<span className="tag is-medium is-info">Début de la manche dans {secondesAvantManche} s</span>
										</p>}

										{role === "joueur" && salon?.status === "waiting" && Number(moi?.bet) > 0 && (
											<p className="has-text-centered mt-4">
												<span className="tag is-medium is-warning">Votre mise : {Number(moi.bet).toFixed(2)} $</span>
											</p>
										)}
										{role === "joueur" && (salon?.status === "finished"
											|| (salon?.status === "waiting" && Number(moi?.bet ?? 0) === 0)) && (
												<form className="field has-addons has-addons-centered mt-2" onSubmit={miser}>
													<div className="control">
														<input
															className="input"
															type="number"
															min="0.01"
															step="0.01"
															placeholder={salon?.status === "finished" ? "Mise pour la prochaine manche" : "Montant"}
															aria-label="Montant de la mise"
															value={montantMise}
															onChange={(e) => setMontantMise(e.target.value)}
															disabled={chargement}
														/>
													</div>
													<div className="control">
														<button className="button is-warning" type="submit" disabled={chargement}>
															{salon?.status === "finished" ? "Miser pour rejouer" : "Miser"}
														</button>
													</div>
												</form>
											)}
										{role === "joueur" && salon?.status === "playing" && Number(moi?.bet ?? 0) === 0 && (
											<p className="has-text-centered mt-4" role="status">La manche est en cours. Vous pourrez miser à la prochaine manche.</p>
										)}
										{/* 										{role === "joueur" && solde !== null && (
											<p className="has-text-centered mt-3">Solde disponible : {solde.toFixed(2)} $</p>
										)} */}
										{role === "joueur" && (
											<div className="buttons is-centered mt-2" aria-label="Actions de blackjack">
												<button
													className="button is-light"
													type="button"
													onClick={() => actionJoueur("hit")}
													disabled={!peutAgir || chargement}
												>
													<span className="icon"><i className="fas fa-plus" /></span><span>Tirer</span>
												</button>
												<button
													className="button is-light"
													type="button"
													onClick={() => actionJoueur("stand")}
													disabled={!peutAgir || chargement}
												>
													<span className="icon"><i className="fas fa-hand-paper" /></span><span>Rester</span>
												</button>
												<button
													className="button is-warning"
													type="button"
													onClick={() => actionJoueur("double")}
													disabled={!peutDoubler || chargement}
													title={solde === null ? "Solde indisponible" : "Disponible avec deux cartes et un solde suffisant"}
												>
													<span className="icon"><i className="fas fa-coins" /></span><span>Doubler</span>
												</button>
											</div>
										)}
									</div>
								</div>
							</div>
						</div>
						{/* Chat de la table : même socket que la page (connecterSocket retourne toujours la même connexion) */}
						<div className="column is-narrow bj-camera-chat-column">
							<Chat salonId={salonId} />
						</div>
					</div>

					{message && (
						<p className="has-text-centered mb-4" role="alert">
							{message}
						</p>
					)}
				</div>
			} {role === "dealer" &&
				<>
					{/* VUE POUR LE CROUPIER */}
					<div className="bj-croupier-page">
						<div className="bj-croupier-colonne">
							{message && (
								<p className="has-text-warning-red mb-0" role="alert">
									{message}
								</p>
							)}
							<div className="buttons is-centered" style={{ display: "flex", justifyContent: "center", gap: "0.75rem", flexWrap: "wrap" }}>
								<button
									className="button is-warning"
									style={{ fontSize: "0.85rem", height: "2.5em", padding: "0 0.9em" }}
									onClick={quitterTable}
									disabled={chargement}
								>
									<span>Retour aux salons</span>
								</button>
								<button
									className="button is-danger"
									style={{ fontSize: "0.85rem", height: "2.5em", padding: "0 0.9em" }}
									onClick={fermerSalon}
									disabled={chargement}
								>
									<span>Fermer le salon</span>
								</button>
								<div className="field has-addons has-addons-centered mt-3">
									<div className="control">
										<button className={`button is-small ${typeTable === "fonce" ? "is-dark is-selected" : ""}`}
											onClick={() => choisirTypeTable("fonce")}>Fond foncé</button>
									</div>
									<div className="control">
										<button className={`button is-small ${typeTable === "creme" ? "is-warning is-selected" : ""}`}
											onClick={() => choisirTypeTable("creme")}>Table crème</button>
									</div>
								</div>
							</div>
							<div className="bj-zone bj-zone-croupier-cam">
								<div className="bj-camera-croupier">
									{statutCamera?.type === "erreur"
										? <p className="bj-camera-erreur" role="status">{statutCamera.texte}</p>
										: filme
											? <video ref={videoRef} muted playsInline aria-label="Aperçu de votre caméra" />
											: image
												? <img src={image} alt="Caméra de la table" />
												: <p className="bj-camera-attente">Connexion à la caméra...</p>}
								</div>
								{secondesAvantManche !== null && <p className="has-text-centered mt-4">
									<span className="tag is-medium is-info">Début de la manche dans {secondesAvantManche} s</span>
								</p>}
							</div>

							<Chat salonId={salonId} />
						</div>
						<div className="bj-joueurs-cartes">

							<TableauPartie
								salon={salon}
								idCompte={null}
								onCancel={annulerManche}
								estCroupier={role === "dealer"}
								titreStatut={titreStatut}
								chargement={chargement}
							/>
						</div>
					</div>
				</>
			}
		</section>
	);
}

export default BlackjackCamera;
