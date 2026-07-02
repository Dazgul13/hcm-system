const admin = require('firebase-admin');

// Initialize Firebase Admin SDK once
if (!admin.apps.length) {
  // Option A: Use a service account JSON file (preferred for local dev)
  // Set GOOGLE_APPLICATION_CREDENTIALS env var pointing to serviceAccount.json
  // OR pass the JSON directly via FIREBASE_SERVICE_ACCOUNT env var (for Render/Vercel)

  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT
    ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
    : require('../../serviceAccount.json');

  admin.initializeApp({
    credential: serviceAccount
      ? admin.credential.cert(serviceAccount)
      : admin.credential.applicationDefault(),
    projectId: process.env.FIREBASE_PROJECT_ID,
  });
}

const db = admin.firestore();
const auth = admin.auth();

module.exports = { admin, db, auth };
