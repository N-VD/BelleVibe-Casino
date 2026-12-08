const fs = require('fs');
const path = require('path');
// Avant les autres require : fonctionsCommunes lit JWT_SECRET au chargement
require('dotenv').config({ path: path.join(__dirname, '.env') });
const http = require('http'); // 1. IMPORTANT : Ne pas oublier d'importer http
const { initialiserSocketServer } = require('./sockets/socketServer');

const express = require('express');
const app = express();
const server = http.createServer(app); // 2. Création du serveur HTTP partagé
const port = process.env.PORT ?? 3000;
const mongoose = require('mongoose');
const cors = require('cors');
const initComptesAutomatiques = require('./initComptes');

const comptesRouter = require('./Routes/Comptes');
const portefeuilleRouter = require('./Routes/Portefeuille');
const creationSalonRouter = require('./Routes/Salon');
const oauthGithubRouter = require('./Routes/OAuthGithub');

app.use(cors());
app.use(express.json());

// Connexion Mongoose pour exécution hors Docker (en local)
const mongoUser = encodeURIComponent(process.env.DB_USER || 'admin');
const mongoPassword = encodeURIComponent(process.env.DB_PASSWORD || '');
const mongoDatabase = process.env.DB_NAME || 'myapp';
const mongoURI = process.env.MONGO_URI
    || `mongodb://${mongoUser}:${mongoPassword}@127.0.0.1:27017/${mongoDatabase}?authSource=admin`;

mongoose.connect(mongoURI)
    .then(async() => {
        console.log("Connecté à MongoDB via Docker avec succès !");
        await initComptesAutomatiques();
    })
    .catch((err) => console.error("Erreur de connexion MongoDB :", err));

app.get("/", (req, res) => {
    res.send("Serveur fonctionne");
});

// 3. Initialisation de Socket.io sur le serveur HTTP
initialiserSocketServer(server);

app.use(comptesRouter);
app.use(portefeuilleRouter);
app.use(creationSalonRouter);
app.use(oauthGithubRouter);

// 4. IMPORTANT : On écoute sur `server.listen` (et non `app.listen`) pour activer Express ET Socket.io sur le même port
server.listen(port, () => {
    console.log(`Serveur démarré sur le port ${port}`);
});