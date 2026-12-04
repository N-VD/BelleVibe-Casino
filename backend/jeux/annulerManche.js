const Salon = require('../models/salon');
const Compte = require('../models/compte');
const Transaction = require('../models/transaction');

function prochaineDate(date) {
    const precedent = date ? new Date(date).getTime() : 0;
    return new Date(Math.max(Date.now(), precedent + 1));
}

async function annulerManche(salonId) {
    const salon = await Salon.findById(salonId);
    if (!salon) {
        const erreur = new Error('Salon introuvable.');
        erreur.statusCode = 404;
        throw erreur;
    }

    if (!['waiting', 'playing'].includes(salon.status)) {
        const erreur = new Error('Cette manche ne peut plus être annulée.');
        erreur.statusCode = 409;
        throw erreur;
    }
    if (salon.players.some((joueur) => joueur.pendingBet)) {
        const erreur = new Error('Une mise est en cours de traitement. Réessayez.');
        erreur.statusCode = 409;
        throw erreur;
    }

    const statutPrecedent = salon.status;
    const debutVerrou = prochaineDate(salon.updated_at);
    const salonVerrouille = await Salon.findOneAndUpdate(
        {
            _id: salonId,
            status: statutPrecedent,
            updated_at: salon.updated_at,
            players: { $not: { $elemMatch: { pendingBet: true } } },
        },
        { $set: { status: 'settling', updated_at: debutVerrou } },
        { new: true },
    );
    if (!salonVerrouille) {
        const erreur = new Error('La manche a changé. Réessayez.');
        erreur.statusCode = 409;
        throw erreur;
    }

    const remboursements = [];
    try {
        for (const joueur of salonVerrouille.players) {
            const mise = Math.round(Number(joueur.bet ?? 0) * 100) / 100;
            if (!Number.isFinite(mise) || mise < 0) {
                throw new Error(`Mise invalide pour le compte ${joueur.id_compte}.`);
            }
            if (mise === 0) continue;

            const compte = await Compte.findByIdAndUpdate(
                joueur.id_compte,
                { $inc: { montant: mise } },
                { new: true },
            );
            if (!compte) throw new Error(`Compte introuvable pour le remboursement : ${joueur.id_compte}`);

            const remboursement = {
                id_compte: joueur.id_compte,
                montant: mise,
                transactionId: null,
            };
            remboursements.push(remboursement);
            const transaction = await Transaction.create({
                id_compte: joueur.id_compte,
                desc: 'Remboursement mise blackjack (manche annulée)',
                montant: mise,
            });
            remboursement.transactionId = transaction._id;
        }

        const salonAnnule = await Salon.findOneAndUpdate(
            { _id: salonId, status: 'settling', updated_at: debutVerrou },
            {
                $set: {
                    status: 'waiting',
                    currentTurnSeat: -1,
                    dealer_hand: [],
                    'players.$[].hands': [],
                    'players.$[].resultats': [],
                    'players.$[].activeHand': 0,
                    'players.$[].bet': 0,
                    'players.$[].pendingBet': false,
                    'players.$[].status': 'waiting',
                    'players.$[].pendingAction': null,
                    'players.$[].isTurn': false,
                    updated_at: prochaineDate(debutVerrou),
                },
            },
            { new: true, runValidators: true },
        );
        if (!salonAnnule) throw new Error('La manche n’a pas pu être remise en attente.');

        return salonAnnule;
    } catch (erreur) {
        for (const remboursement of remboursements.reverse()) {
            try {
                await Compte.findByIdAndUpdate(remboursement.id_compte, {
                    $inc: { montant: -remboursement.montant },
                });
                if (remboursement.transactionId) {
                    await Transaction.findByIdAndDelete(remboursement.transactionId);
                }
            } catch (erreurAnnulation) {
                console.error('Échec de l’annulation du remboursement blackjack :', erreurAnnulation);
            }
        }

        try {
            await Salon.findOneAndUpdate(
                { _id: salonId, status: 'settling', updated_at: debutVerrou },
                { $set: { status: statutPrecedent, updated_at: prochaineDate(debutVerrou) } },
            );
        } catch (erreurDeverrouillage) {
            console.error('Échec du déverrouillage de la manche après une erreur d’annulation :', erreurDeverrouillage);
        }
        throw erreur;
    }
}

module.exports = { annulerManche };
