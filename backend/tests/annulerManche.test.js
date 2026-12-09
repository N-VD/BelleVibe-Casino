const { test } = require('node:test');
const assert = require('node:assert/strict');
const Salon = require('../models/salon');
const Compte = require('../models/compte');
const Transaction = require('../models/transaction');
const { annulerManche } = require('../jeux/annulerManche');

function installerFauxModeles({ echouerTransaction = false } = {}) {
    const originaux = {
        salonFindById: Salon.findById,
        salonFindOneAndUpdate: Salon.findOneAndUpdate,
        compteFindByIdAndUpdate: Compte.findByIdAndUpdate,
        transactionCreate: Transaction.create,
        transactionFindByIdAndDelete: Transaction.findByIdAndDelete,
    };
    const dateInitiale = new Date(1);
    const etat = {
        salon: {
            _id: 'salon-test',
            status: 'playing',
            updated_at: dateInitiale,
            dealer_hand: [{ rang: '10' }],
            currentTurnSeat: 0,
            players: [
                { id_compte: 'joueur-1', bet: 10, hands: [{ cartes: [{ rang: 'A' }] }], status: 'playing' },
                { id_compte: 'joueur-2', bet: 5, hands: [{ cartes: [{ rang: 'K' }] }], status: 'stand' },
            ],
        },
        soldes: { 'joueur-1': 40, 'joueur-2': 15 },
        transactions: [],
    };

    Salon.findById = async () => ({ ...etat.salon });
    Salon.findOneAndUpdate = async (filtre, update) => {
        if (filtre._id !== etat.salon._id
            || filtre.status !== etat.salon.status
            || (filtre.updated_at && filtre.updated_at.getTime() !== etat.salon.updated_at.getTime())) return null;
        if (filtre.players?.$not?.$elemMatch?.pendingBet
            && etat.salon.players.some((joueur) => joueur.pendingBet === true)) return null;

        const changements = update.$set;
        etat.salon.status = changements.status;
        etat.salon.updated_at = changements.updated_at;
        if (changements.currentTurnSeat !== undefined) etat.salon.currentTurnSeat = changements.currentTurnSeat;
        if (changements.dealer_hand) etat.salon.dealer_hand = changements.dealer_hand;
        if (changements['players.$[].hands']) {
            for (const joueur of etat.salon.players) {
                joueur.hands = changements['players.$[].hands'];
                joueur.bet = changements['players.$[].bet'];
                joueur.pendingBet = changements['players.$[].pendingBet'];
                joueur.status = changements['players.$[].status'];
            }
        }
        return { ...etat.salon };
    };
    Compte.findByIdAndUpdate = async (id, update) => {
        etat.soldes[id] += update.$inc.montant;
        return { montant: etat.soldes[id] };
    };
    Transaction.create = async (donnees) => {
        if (echouerTransaction) throw new Error('Échec simulé de la transaction.');
        const transaction = { ...donnees, _id: `transaction-${etat.transactions.length}` };
        etat.transactions.push(transaction);
        return transaction;
    };
    Transaction.findByIdAndDelete = async (id) => {
        etat.transactions = etat.transactions.filter((transaction) => transaction._id !== id);
    };

    return {
        etat,
        restaurer() {
            Salon.findById = originaux.salonFindById;
            Salon.findOneAndUpdate = originaux.salonFindOneAndUpdate;
            Compte.findByIdAndUpdate = originaux.compteFindByIdAndUpdate;
            Transaction.create = originaux.transactionCreate;
            Transaction.findByIdAndDelete = originaux.transactionFindByIdAndDelete;
        },
    };
}

test('annulerManche rembourse toutes les mises et remet la table en attente', async () => {
    const faux = installerFauxModeles();
    try {
        const salon = await annulerManche('salon-test');
        assert.equal(salon.status, 'waiting');
        assert.deepEqual(faux.etat.soldes, { 'joueur-1': 50, 'joueur-2': 20 });
        assert.deepEqual(faux.etat.transactions.map((transaction) => transaction.montant), [10, 5]);
        assert.ok(faux.etat.transactions.every((transaction) => transaction.desc.includes('manche annulée')));
        assert.equal(faux.etat.salon.players.every((joueur) => joueur.bet === 0 && joueur.hands.length === 0), true);
        assert.deepEqual(faux.etat.salon.dealer_hand, []);
    } finally {
        faux.restaurer();
    }
});

test('annulerManche annule les remboursements et libère la manche si une transaction échoue', async () => {
    const faux = installerFauxModeles({ echouerTransaction: true });
    try {
        await assert.rejects(annulerManche('salon-test'), /Échec simulé de la transaction/);
        assert.deepEqual(faux.etat.soldes, { 'joueur-1': 40, 'joueur-2': 15 });
        assert.equal(faux.etat.transactions.length, 0);
        assert.equal(faux.etat.salon.status, 'playing');
    } finally {
        faux.restaurer();
    }
});

test('annulerManche refuse une manche terminée déjà réglée', async () => {
    const faux = installerFauxModeles();
    faux.etat.salon.status = 'finished';
    try {
        await assert.rejects(annulerManche('salon-test'), (erreur) => erreur.statusCode === 409);
        assert.deepEqual(faux.etat.soldes, { 'joueur-1': 40, 'joueur-2': 15 });
    } finally {
        faux.restaurer();
    }
});

test('annulerManche refuse une mise dont le débit est encore en cours', async () => {
    const faux = installerFauxModeles();
    faux.etat.salon.players[0].pendingBet = true;
    try {
        await assert.rejects(annulerManche('salon-test'), (erreur) => erreur.statusCode === 409);
        assert.deepEqual(faux.etat.soldes, { 'joueur-1': 40, 'joueur-2': 15 });
        assert.equal(faux.etat.salon.status, 'playing');
    } finally {
        faux.restaurer();
    }
});

test('annulerManche ne verrouille pas si une mise démarre après sa lecture', async () => {
    const faux = installerFauxModeles();
    Salon.findById = async () => {
        const salon = {
            ...faux.etat.salon,
            players: faux.etat.salon.players.map((joueur) => ({ ...joueur })),
        };
        faux.etat.salon.players[0].pendingBet = true;
        return salon;
    };
    try {
        await assert.rejects(annulerManche('salon-test'), (erreur) => erreur.statusCode === 409);
        assert.deepEqual(faux.etat.soldes, { 'joueur-1': 40, 'joueur-2': 15 });
        assert.equal(faux.etat.salon.status, 'playing');
    } finally {
        faux.restaurer();
    }
});
