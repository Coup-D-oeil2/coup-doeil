# Coup d’œil — application citoyenne

Application web responsive (React + Vite + Supabase). L’accès aux signalements est réservé aux membres connectés.

## Configuration locale
1. Copier `.env.example` vers `.env.local`.
2. Renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (clé publishable/anon uniquement, jamais de clé service_role).
3. Installer les dépendances : `npm install`.
4. Lancer : `npm run dev`.

## Mise à niveau Supabase
Dans SQL Editor, exécuter dans l’ordre les migrations :
- `20261202000100_create_reports.sql` (déjà appliquée sur le projet existant).
- `20261202000200_accounts_reports_storage.sql` (nouvelle migration).

Les signalements historiques restent présents et consultables par les membres. Les anciens enregistrements sans propriétaire ne peuvent pas être modifiés par un compte.

Dans Authentication > Providers, activer Email et configurer la confirmation d’adresse. Dans Authentication > URL Configuration, autoriser l’URL de production et les URL de prévisualisation nécessaires.

## Clés d’accès (passkeys)
Après déploiement sur le domaine final, ouvrir Authentication > Passkeys dans Supabase, activer la fonction, définir un RP Display Name, le RP ID (nom d’hôte nu, sans https://) et les RP Origins (origine HTTPS exacte). Garder le RP ID stable : le changer rend les passkeys déjà enregistrées inutilisables. L’API Passkeys de supabase-js est expérimentale et peut évoluer.

## Photos
Le bucket `report-photos` est privé. Le navigateur utilise MediaPipe Face Detector via TensorFlow.js pour détecter les visages et pixeliser les zones détectées avant téléversement. Seule la version JPEG traitée est envoyée. Si le modèle ou le traitement échoue, l’envoi est annulé. Comme toute détection automatique, ce traitement ne garantit pas de repérer chaque visage (angle, occultation, faible résolution) : pour un usage public à grande échelle, ajouter une validation humaine ou un traitement serveur spécialisé avant diffusion publique.

## Déploiement
Le projet utilise Vercel avec le dépôt GitHub. Définir les deux variables d’environnement ci-dessus en Preview et Production, puis redéployer. Appliquer la migration Supabase avant d’ouvrir l’application aux membres.
