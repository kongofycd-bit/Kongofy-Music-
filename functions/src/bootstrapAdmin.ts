/**
 * One-time CLI bootstrap script to promote an explicitly designated verified user
 * to Kongofy Super Admin using Firebase Admin SDK Custom Claims + /adminAccounts/{uid}.
 *
 * Usage (from /functions with Application Default Credentials / Firebase Admin privileges):
 *   npx tsx src/bootstrapAdmin.ts kongofycd@gmail.com
 *
 * Never expose or bundle this script into client frontend code.
 */
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { KONGOFY_FIRESTORE_DB_ID } from './notificationHelpers';

async function main() {
  const email = (process.argv[2] || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    console.error('Usage: npx tsx src/bootstrapAdmin.ts <verified-admin-email>');
    process.exit(1);
  }

  const app = getApps().length ? getApp() : initializeApp();
  const auth = getAuth(app);
  const db = getFirestore(app, KONGOFY_FIRESTORE_DB_ID);

  const userRecord = await auth.getUserByEmail(email);
  if (!userRecord.emailVerified) {
    console.error(`Refused: email "${email}" is not verified yet in Firebase Authentication.`);
    process.exit(1);
  }

  await auth.setCustomUserClaims(userRecord.uid, {
    ...(userRecord.customClaims ?? {}),
    kongofyAdmin: true,
    adminRole: 'super_admin',
  });
  await auth.revokeRefreshTokens(userRecord.uid);

  await db.doc(`adminAccounts/${userRecord.uid}`).set(
    {
      uid: userRecord.uid,
      email: userRecord.email || email,
      displayName: userRecord.displayName || 'Kongofy Super Admin',
      role: 'super_admin',
      active: true,
      grantedBy: 'cli_bootstrap',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  await db.collection('adminAuditLogs').doc(`boot_${Date.now().toString(36)}`).set({
    logId: `boot_${Date.now().toString(36)}`,
    actorUid: 'cli_bootstrap',
    actorEmail: email,
    actorRole: 'super_admin',
    action: 'BOOTSTRAP_SUPER_ADMIN',
    targetType: 'admin',
    targetId: userRecord.uid,
    summary: `Initial super_admin Custom Claims assigned to ${email}`,
    createdAt: FieldValue.serverTimestamp(),
  });

  console.log(`Success: ${email} (uid=${userRecord.uid}) is now super_admin.`);
}

void main();
