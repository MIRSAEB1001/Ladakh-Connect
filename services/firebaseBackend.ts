import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateEmail,
  type User as FirebaseAuthUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  onSnapshot,
  setDoc,
  waitForPendingWrites,
  writeBatch,
  type CollectionReference,
  type DocumentData,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadString } from 'firebase/storage';
import { auth, db, storage } from '../firebase';
import type { AppNotification, RideOffer, Trip, User, UserRole } from '../types';

export const isLocalBackendMode =
  !!(import.meta as ImportMeta & { env?: Record<string, string | boolean | undefined> }).env?.VITEST ||
  (import.meta as ImportMeta & { env?: Record<string, string | boolean | undefined> }).env?.MODE === 'test' ||
  (import.meta as ImportMeta & { env?: Record<string, string | boolean | undefined> }).env?.VITE_LADAKH_BACKEND === 'local';

type FirebaseAccountRecord = {
  uid: string;
  role: UserRole;
  name: string;
  mobile: string;
  email?: string;
  license?: string;
  avatar?: string;
  vehicleNo?: string;
  vehicleType?: string;
  vehicleImage?: string;
  authEmail: string;
  createdAt: number;
  updatedAt: number;
};

type PassengerRegistrationInput = {
  name: string;
  mobile: string;
  email: string;
  password: string;
  avatar?: string;
};

type DriverRegistrationInput = {
  name: string;
  mobile: string;
  license: string;
  vehicleNo: string;
  vehicleType: string;
  password: string;
  vehicleImage?: string;
};

type LoginInput = {
  role: UserRole;
  identifier: string;
  password: string;
};

const collections = {
  accounts: collection(db, 'accounts'),
  rideOffers: collection(db, 'rideOffers'),
  trips: collection(db, 'trips'),
  notifications: collection(db, 'notifications'),
};

const normalizeMobile = (value: string) => value.replace(/\D/g, '').slice(0, 10);
const normalizeEmail = (value: string) => value.trim().toLowerCase();
const normalizeIdentifier = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');

const toDriverAuthEmail = (mobile: string) => `owner.${normalizeMobile(mobile)}@ladakhconnect.app`;
const getAuthEmailForRegistration = (role: UserRole, identifier: string) =>
  role === 'passenger' ? normalizeEmail(identifier) : toDriverAuthEmail(identifier);

const accountDocRef = (uid: string) => doc(db, 'accounts', uid);

const stripUndefined = <T,>(value: T): T => {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as T;
  }

  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).reduce<Record<string, unknown>>((result, [key, item]) => {
      if (item !== undefined) {
        result[key] = stripUndefined(item);
      }
      return result;
    }, {}) as T;
  }

  return value;
};

const serialize = (value: unknown) => JSON.stringify(value);

const sortById = <T extends { id: number | string }>(items: T[]) =>
  [...items].sort((left, right) => String(left.id).localeCompare(String(right.id)));

const formatFirebaseError = (error: unknown) => {
  const code = typeof error === 'object' && error && 'code' in error ? String((error as { code?: string }).code) : '';

  if (code === 'auth/email-already-in-use') {
    return 'An account already exists with these credentials.';
  }

  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'That login is not correct. Please check your details and try again.';
  }

  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }

  if (code === 'auth/weak-password') {
    return 'Please use a stronger password with at least 6 characters.';
  }

  if (code === 'auth/requires-recent-login') {
    return 'Please log in again before changing this account detail.';
  }

  if (code.startsWith('storage/')) {
    return 'The image upload could not be completed. Please try again.';
  }

  if (code.startsWith('permission-denied')) {
    return 'Firebase permissions are blocking this action. Please check your project rules.';
  }

  return 'The backend request could not be completed. Please try again.';
};

const mapAccountRecordToUser = (account: FirebaseAccountRecord): User => ({
  uid: account.uid,
  role: account.role,
  name: account.name,
  mobile: account.mobile,
  email: account.email,
  license: account.license,
  avatar: account.avatar,
  vehicleNo: account.vehicleNo,
  vehicleType: account.vehicleType,
  vehicleImage: account.vehicleImage,
  authSource: 'firebase',
});

const readAccountRecord = async (uid: string) => {
  const snapshot = await getDoc(accountDocRef(uid));
  return snapshot.exists() ? (snapshot.data() as FirebaseAccountRecord) : null;
};

const uploadImageIfNeeded = async (path: string, value?: string) => {
  if (!value) {
    return undefined;
  }

  if (!value.startsWith('data:')) {
    return value;
  }

  const storageRef = ref(storage, path);
  await uploadString(storageRef, value, 'data_url');
  return getDownloadURL(storageRef);
};

const deleteImageFromUrl = async (url?: string) => {
  if (!url || !url.includes('firebasestorage.googleapis.com')) {
    return;
  }

  try {
    await deleteObject(ref(storage, url));
  } catch {
    // Ignore cleanup failures when replacing an image.
  }
};

const saveAccountRecord = async (uid: string, record: FirebaseAccountRecord) => {
  await setDoc(accountDocRef(uid), stripUndefined(record));
  return record;
};

export const observeFirebaseSession = (
  onUser: (user: User | null) => void,
  onReady: () => void,
  onError?: (message: string) => void,
) =>
  onAuthStateChanged(
    auth,
    async (firebaseUser) => {
      if (!firebaseUser) {
        onUser(null);
        onReady();
        return;
      }

      try {
        const account = await readAccountRecord(firebaseUser.uid);
        onUser(account ? mapAccountRecordToUser(account) : null);
      } catch (error) {
        onError?.(formatFirebaseError(error));
        onUser(null);
      } finally {
        onReady();
      }
    },
    (error) => {
      onError?.(formatFirebaseError(error));
      onReady();
    },
  );

export const registerPassengerOnFirebase = async (input: PassengerRegistrationInput) => {
  const authEmail = getAuthEmailForRegistration('passenger', input.email);
  const credentials = await createUserWithEmailAndPassword(auth, authEmail, input.password);
  const uid = credentials.user.uid;
  const avatar = await uploadImageIfNeeded(`avatars/${uid}/profile`, input.avatar);
  const now = Date.now();

  const record: FirebaseAccountRecord = {
    uid,
    role: 'passenger',
    name: input.name.trim(),
    mobile: normalizeMobile(input.mobile),
    email: normalizeEmail(input.email),
    avatar,
    authEmail,
    createdAt: now,
    updatedAt: now,
  };

  await saveAccountRecord(uid, record);
  return mapAccountRecordToUser(record);
};

export const registerDriverOnFirebase = async (input: DriverRegistrationInput) => {
  const authEmail = getAuthEmailForRegistration('owner', input.mobile);
  const credentials = await createUserWithEmailAndPassword(auth, authEmail, input.password);
  const uid = credentials.user.uid;
  const vehicleImage = await uploadImageIfNeeded(`vehicles/${uid}/cover`, input.vehicleImage);
  const now = Date.now();

  const record: FirebaseAccountRecord = {
    uid,
    role: 'owner',
    name: input.name.trim(),
    mobile: normalizeMobile(input.mobile),
    license: normalizeIdentifier(input.license),
    vehicleNo: input.vehicleNo.trim().toUpperCase(),
    vehicleType: input.vehicleType,
    vehicleImage,
    avatar: vehicleImage,
    authEmail,
    createdAt: now,
    updatedAt: now,
  };

  await saveAccountRecord(uid, record);
  return mapAccountRecordToUser(record);
};

export const loginOnFirebase = async (input: LoginInput) => {
  const authEmail =
    input.role === 'passenger'
      ? getAuthEmailForRegistration('passenger', input.identifier)
      : getAuthEmailForRegistration('owner', input.identifier);

  const credentials = await signInWithEmailAndPassword(auth, authEmail, input.password);
  const account = await readAccountRecord(credentials.user.uid);

  if (!account) {
    throw new Error('Missing account profile in Firebase.');
  }

  return mapAccountRecordToUser(account);
};

export const logoutFromFirebase = async () => {
  await signOut(auth);
};

export const updateFirebaseProfile = async (currentUser: User, updates: Partial<Omit<User, 'role'>>) => {
  const firebaseUser = auth.currentUser;
  if (!firebaseUser) {
    throw new Error('No authenticated Firebase user is available.');
  }

  const currentRecord = await readAccountRecord(firebaseUser.uid);
  if (!currentRecord) {
    throw new Error('Account profile is missing in Firebase.');
  }

  const nextMobile = updates.mobile ? normalizeMobile(updates.mobile) : currentRecord.mobile;

  if (currentUser.role === 'owner' && nextMobile !== currentRecord.mobile) {
    await updateEmail(firebaseUser, toDriverAuthEmail(nextMobile));
  }

  let nextAvatar = updates.avatar ?? currentRecord.avatar;
  let nextVehicleImage = updates.vehicleImage ?? currentRecord.vehicleImage;

  if (updates.avatar && updates.avatar.startsWith('data:')) {
    if (currentRecord.avatar && currentRecord.avatar !== updates.avatar) {
      await deleteImageFromUrl(currentRecord.avatar);
    }
    nextAvatar = await uploadImageIfNeeded(`avatars/${firebaseUser.uid}/profile`, updates.avatar);
  }

  if (updates.vehicleImage && updates.vehicleImage.startsWith('data:')) {
    if (currentRecord.vehicleImage && currentRecord.vehicleImage !== updates.vehicleImage) {
      await deleteImageFromUrl(currentRecord.vehicleImage);
    }
    nextVehicleImage = await uploadImageIfNeeded(`vehicles/${firebaseUser.uid}/cover`, updates.vehicleImage);
    nextAvatar = nextVehicleImage;
  }

  const nextRecord: FirebaseAccountRecord = {
    ...currentRecord,
    name: updates.name?.trim() || currentRecord.name,
    mobile: nextMobile,
    avatar: nextAvatar,
    vehicleNo: updates.vehicleNo?.trim().toUpperCase() || currentRecord.vehicleNo,
    vehicleType: updates.vehicleType || currentRecord.vehicleType,
    vehicleImage: nextVehicleImage,
    email: updates.email ? normalizeEmail(updates.email) : currentRecord.email,
    license: updates.license ? normalizeIdentifier(updates.license) : currentRecord.license,
    authEmail: currentUser.role === 'owner' ? toDriverAuthEmail(nextMobile) : currentRecord.authEmail,
    updatedAt: Date.now(),
  };

  await saveAccountRecord(firebaseUser.uid, nextRecord);
  return mapAccountRecordToUser(nextRecord);
};

const subscribeCollection = <T,>(
  source: CollectionReference<DocumentData, DocumentData>,
  onItems: (items: T[]) => void,
  sortKey?: (item: T) => string | number,
  onError?: (error: unknown) => void,
) =>
  onSnapshot(
    source,
    { includeMetadataChanges: true },
    (snapshot) => {
      const items = snapshot.docs.filter((item) => !item.metadata.hasPendingWrites).map((item) => item.data() as T);
      if (sortKey) {
        onItems([...items].sort((left, right) => String(sortKey(left)).localeCompare(String(sortKey(right)))));
        return;
      }

      onItems(items);
    },
    (error) => {
      onError?.(error);
    },
  );

export const subscribeRideOffers = (onItems: (items: RideOffer[]) => void, onError?: (error: unknown) => void) =>
  subscribeCollection<RideOffer>(collections.rideOffers, onItems, (item) => item.id, onError);

export const subscribeTrips = (onItems: (items: Trip[]) => void, onError?: (error: unknown) => void) =>
  subscribeCollection<Trip>(collections.trips, onItems, (item) => item.id, onError);

export const subscribeNotifications = (onItems: (items: AppNotification[]) => void, onError?: (error: unknown) => void) =>
  subscribeCollection<AppNotification>(collections.notifications, onItems, (item) => item.id, onError);

type MarketplaceCommitInput = {
  rideOffersToUpsert?: RideOffer[];
  rideOfferIdsToDelete?: number[];
  tripsToUpsert?: Trip[];
  tripIdsToDelete?: number[];
  notificationsToUpsert?: AppNotification[];
  notificationIdsToDelete?: string[];
};

export const commitMarketplaceChanges = async ({
  rideOffersToUpsert = [],
  rideOfferIdsToDelete = [],
  tripsToUpsert = [],
  tripIdsToDelete = [],
  notificationsToUpsert = [],
  notificationIdsToDelete = [],
}: MarketplaceCommitInput) => {
  const batch = writeBatch(db);

  rideOffersToUpsert.forEach((offer) => {
    batch.set(doc(collections.rideOffers, String(offer.id)), stripUndefined(offer));
  });

  rideOfferIdsToDelete.forEach((offerId) => {
    batch.delete(doc(collections.rideOffers, String(offerId)));
  });

  tripsToUpsert.forEach((trip) => {
    batch.set(doc(collections.trips, String(trip.id)), stripUndefined(trip));
  });

  tripIdsToDelete.forEach((tripId) => {
    batch.delete(doc(collections.trips, String(tripId)));
  });

  notificationsToUpsert.forEach((notification) => {
    batch.set(doc(collections.notifications, String(notification.id)), stripUndefined(notification));
  });

  notificationIdsToDelete.forEach((notificationId) => {
    batch.delete(doc(collections.notifications, String(notificationId)));
  });

  await batch.commit();
  await waitForPendingWrites(db);
};

export const confirmRideOfferOnServer = async (offerId: number) => {
  const snapshot = await getDocFromServer(doc(collections.rideOffers, String(offerId)));
  return snapshot.exists() ? (snapshot.data() as RideOffer) : null;
};

const syncCollectionDiff = async <T extends { id: number | string }>(
  source: CollectionReference<DocumentData, DocumentData>,
  previousItems: T[],
  nextItems: T[],
) => {
  const previous = new Map(previousItems.map((item) => [String(item.id), stripUndefined(item)]));
  const next = new Map(nextItems.map((item) => [String(item.id), stripUndefined(item)]));
  const batch = writeBatch(db);
  let hasChanges = false;

  next.forEach((item, id) => {
    if (serialize(previous.get(id)) !== serialize(item)) {
      batch.set(doc(source, id), item);
      hasChanges = true;
    }
  });

  previous.forEach((_, id) => {
    if (!next.has(id)) {
      batch.delete(doc(source, id));
      hasChanges = true;
    }
  });

  if (hasChanges) {
    await batch.commit();
  }
};

export const syncRideOffersDiff = (previousItems: RideOffer[], nextItems: RideOffer[]) =>
  syncCollectionDiff(collections.rideOffers, sortById(previousItems), sortById(nextItems));

export const syncTripsDiff = (previousItems: Trip[], nextItems: Trip[]) =>
  syncCollectionDiff(collections.trips, sortById(previousItems), sortById(nextItems));

export const syncNotificationsDiff = (previousItems: AppNotification[], nextItems: AppNotification[]) =>
  syncCollectionDiff(collections.notifications, sortById(previousItems), sortById(nextItems));

export const formatBackendError = formatFirebaseError;
export const getCurrentFirebaseUser = () => auth.currentUser;
