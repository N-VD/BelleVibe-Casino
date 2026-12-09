# Equipe
##  Role
| <div align="center">**Role**</div>|<div align="center">**Qui**</div>|<div align="center">**Responsabilité**</div>|
|:---|:---|:---|
|**Product owner**| Jerôme | Celui qui decide quoi ajouter avec l'aide du backlog |    
|**Client** | Prof: Dorra Riahi | Approuve le sujet, juge notre progression et nos travaux |
|**Scrum Master**| Raphaël | Celui qui organise les rencontres et avertis les nouvelles aux absents |
|**Équipe de développement**| Jerôme, Kerian, Andy, Raphaël | En charge du développement |




##  Rituel
* **Mêlée quotidienne :** Au debut du cours,courte resumer de ce que nous avons fait en repondant a  3 question : 
    * **progression ?**
    * **sujet?**
    * **probleme rencontrer ?**
 <br>   

* **La Planification:**  Apres la **[Mêlée quotidienne](https://archambaultv.github.io/2026A-420-5D1-MA-Gr2/docs/notes_de_cours/agile/agile_et_scrum#la-m%C3%AAl%C3%A9e-quotidienne-concr%C3%A8tement)**, nous allons planifier la suite du projet
 * QUOI : la priorité
 * Comment : repartire les taches
 <br>

* **La revue:** C'es la phase ou toute l'equipe s'assure que tout les fonctionalité marchent.
    * Test operationnel
    * Les ameliorations à faire
    * Repondre aux question de la cliente
    * Ajuster le backlong
    <br>
* **Retrospective :** Discution en groupe de ce qu'il s'est passé
    * choisir ce qu'on garder ou rejeter pour les prochains sprints
    * les problemes qui nous a fais ralentir durant le projet
    * des idées pour le prochain sprint






## Définition de "Terminer"
* Le travaille est consirer comme termienr si il repond a ses condition.
    * **Tous les branchs sont merg dans la branch principal**
    * **Toutes les fonctionnalités de l'application sont a jour et fonctionnel**
    * **Aucun message erreur lors la console**
    * **Toutes les criteres du travail sont respecter**
    * **l'application démarre toujours avec Docker à partir d'un clone neuf.** 



## Conventions
Structure
* **branch**
    * **D=Daniel,K=Kerian,R=Raphael,A=Andy,J=Jerome**
* **commit**
    * git commit -m *ajout,modif,corection+nom de la partie modifier*
* **revu**
    * git merge nom branch 




## Contribution individuelle (Sprint 1)
[Contribution](https://github.com/N-VD/Projet-3/issues?q=is%3Aissue+state%3Aclosed)
| **Développeur** | **Description** |
|:---|:---|
| Jérome | A créé l'infrastructure Docker, a mis à jour le journal.md, et a développé l'IA pour reconnaître les cartes. |
| Raphaël | S'est occupé des tests unitaires et de toutes les requêtes d'ajout et de retrait d'argent dans l'application. |
| Andy | A géré le système d'authentification et a participé à plusieurs autres tâches sur le projet pour assister les autres développeurs. |
| Daniel | S'est occupé de la connexion de la base de données avec Docker et a travaillé sur les tests unitaires. |
| Kerian | S'est occupé du jeu de blackjack dans l'application (connexion à la partie et déroulement). |



## Contribution individuelle (Sprint 2)
[Contribution](https://github.com/N-VD/Projet-3/issues?q=is%3Aissue+state%3Aclosed)
| **Développeur** | **Description** |
|:---|:---|
| Jérome | Il s'est occupé de finaliser l'IA pour reconnaitre les cartes, ainsi que l'impémentation de la connexion avec OAuth2 de github |
| Raphaël | Il a fait l'affichage de l'historique, réglé l'ajout de d'argent, ajouté la modification du mot de passe et du nom d'utilisateur |
| Andy | Il s'est occupé de pouvoir visionner les parties en tant qu'invité ou en mode spectateur |
| Daniel | Il a implémenté les websockets pour les parties et a fait en sorte de bloquer toutes attaques d'injection SQL et XSS |
| Kerian | Il a réglé comment les transactions étaient caluclées lors de la partie, de plus que de faire un petit clean up des fichiers |


## Contribution individuelle (Sprint 3)
[Contribution](https://github.com/N-VD/Projet-3/issues?q=is%3Aissue+state%3Aclosed)
| **Développeur** | **Description** |
|:---|:---|
| Jérome | Il s'est occupé de faire le déploiement sur son homelab chez lui, implémenter l'IA complête dans le projet et de pouvoir miser sur une main |
| Raphaël | Il s'est occupé de faire toute la vue du croupier de faire en sorte qu'il puisse voir les cartes des joueurs et leur actions |
| Daniel | Il a ajouté un fonctionnalité de ban temporaire du compte, pouvoir passer de specateur à joueur ainsi que de retirer le montant total du solde |
| Daniel | Il s'est occupé d'ajouter un live-chat pour que les joueurs puissent communiqué ainsi que des websockets dans le salon pour un rafraichissement en temps réel |
| Kerian | Il a réglé l'implémentation des websockets et du jeu en général avec la nouvelle ia ainsi que de pouvoir supprimer son compte pour de bon |
