import { initializeApp } from 'firebase/app';
import { createUserWithEmailAndPassword, deleteUser, getAuth, signOut } from 'firebase/auth';
import { collection, deleteDoc, doc, getDocs, getFirestore, setDoc, writeBatch } from 'firebase/firestore';
import { deleteObject, getStorage, ref } from 'firebase/storage';

const firebaseConfig = {
  apiKey: 'AIzaSyDhCOMgDyxHrC_c5XqqKl_MopFpiZiD00M',
  authDomain: 'ladakh-connect-8fd80.firebaseapp.com',
  projectId: 'ladakh-connect-8fd80',
  storageBucket: 'ladakh-connect-8fd80.firebasestorage.app',
  messagingSenderId: '123365996700',
  appId: '1:123365996700:web:7719b13b22d10d8f299559',
  measurementId: 'G-9DE7J6TDLZ',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

const syntheticNamePattern =
  /^(codex|probe|flow|seat|life|vis|real|final|cancel|lifecycle|mode check|live driver|future driver|debug|demo|dummy|sample|test)(\b|[\s-_])/i;
const syntheticDriverPattern = /^driver\d+$/i;
const syntheticEmailPattern = /@example\.com$/i;

const chunk = (items, size) => {
  const chunks = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
};

const deleteStorageUrl = async (url) => {
  if (!url || typeof url !== 'string' || !url.includes('firebasestorage.googleapis.com')) {
    return;
  }

  try {
    await deleteObject(ref(storage, url));
  } catch {
    // Ignore storage cleanup failures for already-removed assets.
  }
};

const createCleanupSession = async () => {
  const email = `cleanup.${Date.now()}@example.com`;
  const password = 'cleanup-bridge-123';
  const credentials = await createUserWithEmailAndPassword(auth, email, password);
  const now = Date.now();
  await setDoc(doc(db, 'accounts', credentials.user.uid), {
    uid: credentials.user.uid,
    role: 'passenger',
    name: 'Cleanup Bridge',
    mobile: `9${String(now).slice(-9)}`,
    email,
    authEmail: email,
    createdAt: now,
    updatedAt: now,
  });

  return credentials.user;
};

const isSyntheticAccount = (account) => {
  const name = String(account.name || '').trim();
  const email = String(account.email || '').trim();
  return syntheticNamePattern.test(name) || syntheticDriverPattern.test(name) || syntheticEmailPattern.test(email);
};

const main = async () => {
  let cleanupUser = null;

  try {
    cleanupUser = await createCleanupSession();

    const accountsSnapshot = await getDocs(collection(db, 'accounts'));
    const accounts = accountsSnapshot.docs.map((item) => ({ docId: item.id, ...item.data() }));
    const syntheticAccounts = accounts.filter(isSyntheticAccount);
    const syntheticMobiles = new Set(syntheticAccounts.map((item) => String(item.mobile || '')).filter(Boolean));
    const syntheticUids = new Set(syntheticAccounts.map((item) => String(item.uid || item.docId || '')).filter(Boolean));

    const rideOffersSnapshot = await getDocs(collection(db, 'rideOffers'));
    const rideOffers = rideOffersSnapshot.docs.map((item) => ({ docId: item.id, ...item.data() }));
    const syntheticRideOffers = rideOffers.filter((offer) => {
      const driverName = String(offer.driverName || '').trim();
      const driverId = String(offer.driverId || '').trim();
      return syntheticNamePattern.test(driverName) || syntheticDriverPattern.test(driverName) || syntheticMobiles.has(driverId);
    });
    const syntheticRideIds = new Set(syntheticRideOffers.map((item) => String(item.id || item.docId)));

    const tripsSnapshot = await getDocs(collection(db, 'trips'));
    const trips = tripsSnapshot.docs.map((item) => ({ docId: item.id, ...item.data() }));
    const syntheticTrips = trips.filter((trip) => {
      const driverName = String(trip.driverName || '').trim();
      const passengerName = String(trip.passengerId || '').trim();
      const driverId = String(trip.driverId || '').trim();
      const passengerMobile = String(trip.passengerMobile || '').trim();
      const offerId = String(trip.offerId || '').trim();
      return (
        syntheticNamePattern.test(driverName) ||
        syntheticNamePattern.test(passengerName) ||
        syntheticDriverPattern.test(driverName) ||
        syntheticMobiles.has(driverId) ||
        syntheticMobiles.has(passengerMobile) ||
        syntheticRideIds.has(offerId)
      );
    });
    const syntheticTripIds = new Set(syntheticTrips.map((item) => String(item.id || item.docId)));

    const notificationsSnapshot = await getDocs(collection(db, 'notifications'));
    const notifications = notificationsSnapshot.docs.map((item) => ({ docId: item.id, ...item.data() }));
    const syntheticNotifications = notifications.filter((notification) => {
      const body = `${notification.title || ''} ${notification.body || ''}`.trim();
      const userMobile = String(notification.userMobile || '').trim();
      const tripId = String(notification.tripId || '').trim();
      const offerId = String(notification.offerId || '').trim();
      return (
        syntheticMobiles.has(userMobile) ||
        syntheticTripIds.has(tripId) ||
        syntheticRideIds.has(offerId) ||
        syntheticNamePattern.test(body) ||
        syntheticDriverPattern.test(body)
      );
    });

    for (const account of syntheticAccounts) {
      await deleteStorageUrl(account.avatar);
      await deleteStorageUrl(account.vehicleImage);
    }

    for (const group of chunk(syntheticNotifications, 400)) {
      const batch = writeBatch(db);
      group.forEach((item) => batch.delete(doc(db, 'notifications', String(item.docId))));
      await batch.commit();
    }

    for (const group of chunk(syntheticTrips, 400)) {
      const batch = writeBatch(db);
      group.forEach((item) => batch.delete(doc(db, 'trips', String(item.docId))));
      await batch.commit();
    }

    for (const group of chunk(syntheticRideOffers, 400)) {
      const batch = writeBatch(db);
      group.forEach((item) => batch.delete(doc(db, 'rideOffers', String(item.docId))));
      await batch.commit();
    }

    for (const group of chunk(syntheticAccounts, 400)) {
      const batch = writeBatch(db);
      group.forEach((item) => batch.delete(doc(db, 'accounts', String(item.docId))));
      await batch.commit();
    }

    console.log(
      JSON.stringify(
        {
          cleanedAccounts: syntheticAccounts.length,
          cleanedRideOffers: syntheticRideOffers.length,
          cleanedTrips: syntheticTrips.length,
          cleanedNotifications: syntheticNotifications.length,
          matchedMobiles: [...syntheticMobiles],
          matchedUids: [...syntheticUids],
        },
        null,
        2,
      ),
    );
  } finally {
    if (cleanupUser) {
      try {
        await deleteDoc(doc(db, 'accounts', cleanupUser.uid));
      } catch {
        // Ignore cleanup doc deletion errors.
      }
      try {
        await deleteUser(cleanupUser);
      } catch {
        // If the auth user cannot be deleted, sign out so the session is not left active.
        try {
          await signOut(auth);
        } catch {
          // Ignore sign-out failure.
        }
      }
    }
  }
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
