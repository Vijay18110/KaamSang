import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';

export function pushSettings(env = process.env) {
  const config = { apiKey: env.FIREBASE_WEB_API_KEY, appId: env.FIREBASE_WEB_APP_ID,
    projectId: env.FIREBASE_PROJECT_ID, messagingSenderId: env.FIREBASE_SENDER_ID };
  return Object.values(config).every(Boolean) && env.FIREBASE_VAPID_KEY
    ? { config, vapidKey: env.FIREBASE_VAPID_KEY } : null;
}

export async function deliverPush(db, userId, messaging) {
  const devices = db.collection('push_devices');
  const rows = await devices.find({ userId, expires: { $gt: new Date() } }).limit(100).toArray();
  if (!rows.length) return;
  const result = await messaging.sendEachForMulticast({
    tokens: rows.map(row => row._id),
    notification: { title: 'KaamSang', body: 'You have a new update in Activity.' },
  });
  const invalid = rows.filter((_, i) => ['messaging/invalid-registration-token',
    'messaging/registration-token-not-registered'].includes(result.responses[i].error?.code));
  if (invalid.length) await devices.deleteMany({ userId, _id: { $in: invalid.map(row => row._id) } });
}

export function startPush(db) {
  const settings = pushSettings();
  if (!settings) return;
  const messaging = getMessaging(initializeApp({ credential: applicationDefault(), projectId: settings.config.projectId }));
  const stream = db.collection('notifications').watch([{ $match: { operationType: 'insert' } }]);
  stream.on('change', event => {
    deliverPush(db, event.fullDocument.user_id, messaging).catch(() => console.warn('Push dispatch failed'));
  });
  stream.on('error', () => console.warn('Push stream unavailable'));
  return stream;
}
