import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { auth } from '../firebase';
import { VEHICLES } from '../constants';
import { AppNotification, ChatMessage, RideOffer, Trip, TripStatus, User, UserRole } from '../types';
import {
  commitMarketplaceChanges,
  confirmRideOfferOnServer,
  formatBackendError,
  isLocalBackendMode,
  loginOnFirebase,
  logoutFromFirebase,
  observeFirebaseSession,
  registerDriverOnFirebase,
  registerPassengerOnFirebase,
  subscribeNotifications,
  subscribeRideOffers,
  subscribeTrips,
  updateFirebaseProfile,
} from '../services/firebaseBackend';

interface RegisterPassengerInput {
  name: string;
  mobile: string;
  email: string;
  password: string;
  avatar?: string;
}

interface RegisterDriverInput {
  name: string;
  mobile: string;
  license: string;
  vehicleNo: string;
  vehicleType: string;
  password: string;
  vehicleImage?: string;
}

interface LoginInput {
  role: UserRole;
  identifier: string;
  password: string;
}

interface BookTripDetails
  extends Omit<
    Trip,
    'id' | 'status' | 'passengerId' | 'passengerMobile' | 'driverName' | 'driverId' | 'driverImage' | 'vehicleNo' | 'messages' | 'createdAt'
  > {
  driverName?: string;
  driverId?: string;
  driverImage?: string;
  vehicleNo?: string;
}

interface AppActionResult {
  ok: boolean;
  error?: string;
}

interface AppContextType {
  backendMode: 'local' | 'firebase';
  sessionReady: boolean;
  user: User | null;
  trips: Trip[];
  rideOffers: RideOffer[];
  notifications: AppNotification[];
  registerPassenger: (input: RegisterPassengerInput) => Promise<AppActionResult>;
  registerDriver: (input: RegisterDriverInput) => Promise<AppActionResult>;
  login: (input: LoginInput) => Promise<AppActionResult>;
  logout: () => Promise<void>;
  updateUserProfile: (updates: Partial<Omit<User, 'role'>>) => Promise<AppActionResult>;
  bookTrip: (tripDetails: BookTripDetails, offerId?: number) => Promise<Trip | null>;
  cancelTrip: (tripId: number) => Promise<boolean>;
  publishRide: (
    offer: Omit<RideOffer, 'id' | 'driverName' | 'driverId' | 'driverImage' | 'bookedSeats' | 'blockedSeats' | 'rating'>,
  ) => Promise<RideOffer | null>;
  deleteRide: (offerId: number) => boolean;
  updateTripStatus: (tripId: number, status: TripStatus) => Promise<boolean>;
  sendMessage: (tripId: number, text: string) => void;
  rateTrip: (tripId: number, rating: number) => void;
  toggleSeatBlock: (offerId: number, seatNumber: number) => void;
  clearNotifications: () => void;
}

type LocalAccount = {
  role: UserRole;
  name: string;
  mobile: string;
  password: string;
  email?: string;
  license?: string;
  avatar?: string;
  vehicleNo?: string;
  vehicleType?: string;
  vehicleImage?: string;
};

const AppContext = createContext<AppContextType | undefined>(undefined);

const storageKeys = {
  user: 'ladakh-connect:v2:user',
  trips: 'ladakh-connect:v2:trips',
  rideOffers: 'ladakh-connect:v2:ride-offers',
  notifications: 'ladakh-connect:v2:notifications',
  accounts: 'ladakh-connect:v2:accounts',
};

const backendMode: 'local' | 'firebase' = isLocalBackendMode ? 'local' : 'firebase';

const readStorage = <T,>(key: string, fallback: T): T => {
  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const writeStorage = <T,>(key: string, value: T) => {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(key, JSON.stringify(value));
};

const clearLegacyStorage = () => {
  if (typeof window === 'undefined') {
    return;
  }

  Object.values(storageKeys).forEach((key) => window.localStorage.removeItem(key));
};

const readLocalAccounts = () => readStorage<LocalAccount[]>(storageKeys.accounts, []);
const writeLocalAccounts = (accounts: LocalAccount[]) => writeStorage(storageKeys.accounts, accounts);

const normalizeMobile = (value: string) => value.replace(/\D/g, '').slice(0, 10);
const normalizeEmail = (value: string) => value.trim().toLowerCase();
const normalizeIdentifier = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');

const localAccountToUser = (account: LocalAccount): User => ({
  role: account.role,
  name: account.name,
  mobile: account.mobile,
  email: account.email,
  license: account.license,
  avatar: account.avatar,
  vehicleNo: account.vehicleNo,
  vehicleType: account.vehicleType,
  vehicleImage: account.vehicleImage,
  authSource: 'local',
});

const updateLocalAccount = (currentUser: User, nextUser: User) => {
  const accounts = readLocalAccounts().map((account) => {
    if (account.role !== currentUser.role || account.mobile !== currentUser.mobile) {
      return account;
    }

    return {
      ...account,
      name: nextUser.name,
      mobile: nextUser.mobile,
      email: nextUser.email,
      license: nextUser.license,
      avatar: nextUser.avatar,
      vehicleNo: nextUser.vehicleNo,
      vehicleType: nextUser.vehicleType,
      vehicleImage: nextUser.vehicleImage,
    };
  });

  writeLocalAccounts(accounts);
};

const findLocalAccount = (role: UserRole, identifier: string) => {
  const normalizedIdentifier = identifier.trim().toLowerCase();
  const normalizedAlpha = normalizeIdentifier(identifier);

  return readLocalAccounts().find((account) => {
    if (account.role !== role) {
      return false;
    }

    if (role === 'passenger') {
      return account.mobile === normalizeMobile(identifier) || normalizeEmail(account.email || '') === normalizedIdentifier;
    }

    return (
      account.mobile === normalizeMobile(identifier) ||
      normalizeIdentifier(account.license || '') === normalizedAlpha ||
      normalizeIdentifier(account.vehicleNo || '') === normalizedAlpha
    );
  });
};

const upsertLocalAccount = (account: LocalAccount) => {
  const nextAccounts = [account, ...readLocalAccounts()].filter((item, index, items) => {
    const matches =
      item.role === account.role &&
      (item.mobile === account.mobile ||
        (!!account.email && normalizeEmail(item.email || '') === normalizeEmail(account.email)) ||
        (!!account.license && normalizeIdentifier(item.license || '') === normalizeIdentifier(account.license)) ||
        (!!account.vehicleNo && normalizeIdentifier(item.vehicleNo || '') === normalizeIdentifier(account.vehicleNo)));

    return !matches || items[index] === account;
  });

  writeLocalAccounts(nextAccounts);
};

const buildNotification = (data: Omit<AppNotification, 'id' | 'timestamp'> & { timestamp?: number }): AppNotification => ({
  id: `${Date.now()}-${Math.random()}`,
  timestamp: data.timestamp ?? Date.now(),
  ...data,
});

const parseDeparture = (date: string, time: string) => {
  const [clock, suffix] = time.split(' ');
  const [rawHour, rawMinute] = clock.split(':').map(Number);
  let hour = rawHour;
  if (suffix === 'PM' && hour < 12) hour += 12;
  if (suffix === 'AM' && hour === 12) hour = 0;
  const departure = new Date(`${date}T00:00:00`);
  departure.setHours(hour, rawMinute, 0, 0);
  return departure;
};

const isOfferExpired = (offer: RideOffer, now = Date.now()) => parseDeparture(offer.date, offer.time).getTime() < now;
const isOfferStale = (offer: RideOffer, now = Date.now()) => parseDeparture(offer.date, offer.time).getTime() + 24 * 60 * 60 * 1000 < now;

const vehicleSeatCountByType = new Map(VEHICLES.map((vehicle) => [vehicle.type, vehicle.seats]));

const normalizeRideOffer = (offer: RideOffer): RideOffer => {
  const vehicleSeatCount = vehicleSeatCountByType.get(offer.vehicleType);
  if (!vehicleSeatCount || offer.totalSeats === vehicleSeatCount) {
    return offer;
  }

  return {
    ...offer,
    totalSeats: vehicleSeatCount,
    bookedSeats: offer.bookedSeats.filter((seat) => seat <= vehicleSeatCount),
    blockedSeats: offer.blockedSeats.filter((seat) => seat <= vehicleSeatCount),
  };
};

const serializeForSync = (items: unknown) => JSON.stringify(items);
const sortById = <T extends { id: string | number }>(items: T[]): T[] =>
  [...items].sort((left, right) => String(left.id).localeCompare(String(right.id)));

const initialNotifications: AppNotification[] = [];
const initialOffers: RideOffer[] = [];

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [sessionReady, setSessionReady] = useState(backendMode === 'local');
  const [user, setUser] = useState<User | null>(() => (backendMode === 'local' ? readStorage<User | null>(storageKeys.user, null) : null));
  const [trips, setTrips] = useState<Trip[]>(() => (backendMode === 'local' ? readStorage<Trip[]>(storageKeys.trips, []) : []));
  const [rideOffers, setRideOffers] = useState<RideOffer[]>(() =>
    backendMode === 'local' ? readStorage<RideOffer[]>(storageKeys.rideOffers, initialOffers).map(normalizeRideOffer) : [],
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    backendMode === 'local' ? readStorage<AppNotification[]>(storageKeys.notifications, initialNotifications) : [],
  );
  const [timeCursor, setTimeCursor] = useState(() => Date.now());
  const tripsRef = useRef(trips);
  const rideOffersRef = useRef(rideOffers);
  const notificationsRef = useRef(notifications);
  const syncedTripsRef = useRef<Trip[]>(trips);
  const syncedRideOffersRef = useRef<RideOffer[]>(rideOffers);
  const syncedNotificationsRef = useRef<AppNotification[]>(notifications);
  const collectionsReadyRef = useRef(backendMode === 'local');

  useEffect(() => {
    const timer = window.setInterval(() => setTimeCursor(Date.now()), 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    tripsRef.current = trips;
  }, [trips]);

  useEffect(() => {
    rideOffersRef.current = rideOffers;
  }, [rideOffers]);

  useEffect(() => {
    notificationsRef.current = notifications;
  }, [notifications]);

  useEffect(() => {
    if (backendMode !== 'local') {
      return;
    }

    if (user) {
      writeStorage(storageKeys.user, user);
    } else if (typeof window !== 'undefined') {
      window.localStorage.removeItem(storageKeys.user);
    }
  }, [user]);

  useEffect(() => {
    if (backendMode !== 'local') return;
    writeStorage(storageKeys.trips, trips);
  }, [trips]);

  useEffect(() => {
    if (backendMode !== 'local') return;
    writeStorage(storageKeys.rideOffers, rideOffers);
  }, [rideOffers]);

  useEffect(() => {
    if (backendMode !== 'local') return;
    writeStorage(storageKeys.notifications, notifications);
  }, [notifications]);

  useEffect(() => {
    if (backendMode !== 'local') {
      clearLegacyStorage();
      const readyFallback = window.setTimeout(() => setSessionReady(true), 3500);
      const unsubscribe = observeFirebaseSession(
        (nextUser) => {
          setUser(nextUser);
          if (!nextUser) {
            setTrips([]);
            setRideOffers([]);
            setNotifications([]);
            syncedTripsRef.current = [];
            syncedRideOffersRef.current = [];
            syncedNotificationsRef.current = [];
            collectionsReadyRef.current = false;
          }
        },
        () => {
          window.clearTimeout(readyFallback);
          setSessionReady(true);
        },
        () => {
          window.clearTimeout(readyFallback);
          setSessionReady(true);
        },
      );

      return () => {
        window.clearTimeout(readyFallback);
        unsubscribe();
      };
    }

    return undefined;
  }, []);

  useEffect(() => {
    if (backendMode === 'local' || !user?.uid || auth.currentUser?.uid !== user.uid) {
      return;
    }

    collectionsReadyRef.current = false;
    let ridesReady = false;
    let tripsReady = false;
    let notificationsReady = false;
    const readyFallback = window.setTimeout(() => setSessionReady(true), 4000);

    const markReady = () => {
      if (ridesReady && tripsReady && notificationsReady) {
        collectionsReadyRef.current = true;
        window.clearTimeout(readyFallback);
        setSessionReady(true);
      }
    };

    const settleRides = () => {
      ridesReady = true;
      markReady();
    };

    const settleTrips = () => {
      tripsReady = true;
      markReady();
    };

    const settleNotifications = () => {
      notificationsReady = true;
      markReady();
    };

    const unsubscribeRideOffers = subscribeRideOffers(
      (items) => {
        const nextItems = items.map(normalizeRideOffer);
        syncedRideOffersRef.current = nextItems;
        settleRides();
        if (serializeForSync(sortById(nextItems)) !== serializeForSync(sortById(rideOffersRef.current))) {
          setRideOffers(nextItems);
        }
      },
      () => settleRides(),
    );

    const unsubscribeTrips = subscribeTrips(
      (items) => {
        syncedTripsRef.current = items;
        settleTrips();
        if (serializeForSync(sortById(items)) !== serializeForSync(sortById(tripsRef.current))) {
          setTrips(items);
        }
      },
      () => settleTrips(),
    );

    const unsubscribeNotifications = subscribeNotifications(
      (items) => {
        const nextItems = [...items].sort((left, right) => right.timestamp - left.timestamp);
        syncedNotificationsRef.current = nextItems;
        settleNotifications();
        if (serializeForSync(sortById(nextItems)) !== serializeForSync(sortById(notificationsRef.current))) {
          setNotifications(nextItems);
        }
      },
      () => settleNotifications(),
    );

    return () => {
      window.clearTimeout(readyFallback);
      collectionsReadyRef.current = false;
      unsubscribeRideOffers();
      unsubscribeTrips();
      unsubscribeNotifications();
    };
  }, [user?.uid]);

  useEffect(() => {
    if (backendMode !== 'local' || typeof window === 'undefined') {
      return;
    }

    const syncFromStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) {
        return;
      }

      if (!event.key) {
        setTrips(readStorage<Trip[]>(storageKeys.trips, []));
        setRideOffers(readStorage<RideOffer[]>(storageKeys.rideOffers, initialOffers).map(normalizeRideOffer));
        setNotifications(readStorage<AppNotification[]>(storageKeys.notifications, initialNotifications));
        return;
      }

      if (event.key === storageKeys.trips) {
        setTrips(readStorage<Trip[]>(storageKeys.trips, []));
      }

      if (event.key === storageKeys.rideOffers) {
        setRideOffers(readStorage<RideOffer[]>(storageKeys.rideOffers, initialOffers).map(normalizeRideOffer));
      }

      if (event.key === storageKeys.notifications) {
        setNotifications(readStorage<AppNotification[]>(storageKeys.notifications, initialNotifications));
      }
    };

    window.addEventListener('storage', syncFromStorage);
    return () => window.removeEventListener('storage', syncFromStorage);
  }, []);

  const pushNotifications = useCallback((items: AppNotification[]) => {
    setNotifications((current) => [...items, ...current].sort((left, right) => right.timestamp - left.timestamp));
  }, []);

  useEffect(() => {
    const staleOffers = rideOffers.filter((offer) => isOfferStale(offer, timeCursor));
    if (staleOffers.length === 0) {
      return;
    }

    const staleOfferIds = new Set(staleOffers.map((offer) => offer.id));
    const staleTrips = trips.filter(
      (trip) => typeof trip.offerId === 'number' && staleOfferIds.has(trip.offerId) && trip.status !== 'COMPLETED' && trip.status !== 'CANCELLED',
    );

    const nextRideOffers = rideOffers.filter((offer) => !staleOfferIds.has(offer.id));
    setRideOffers(nextRideOffers);

    const nextTrips =
      staleTrips.length > 0
        ? trips.map((trip) =>
            typeof trip.offerId === 'number' && staleOfferIds.has(trip.offerId) && trip.status !== 'COMPLETED' && trip.status !== 'CANCELLED'
              ? { ...trip, status: 'CANCELLED' as TripStatus }
              : trip,
          )
        : trips;
    if (staleTrips.length > 0) {
      setTrips(nextTrips);
    }

    const createdNotifications = [
      ...staleOffers.map((offer) =>
        buildNotification({
          audience: 'owner',
          userMobile: offer.driverId,
          offerId: offer.id,
          title: 'Ride expired from marketplace',
          body: `${offer.from} to ${offer.to} was not completed within 24 hours of departure and has been auto-cancelled.`,
          tone: 'warning',
        }),
      ),
      ...staleTrips.map((trip) =>
        buildNotification({
          audience: 'passenger',
          userMobile: trip.passengerMobile,
          tripId: trip.id,
          offerId: trip.offerId,
          title: 'Booking auto-cancelled',
          body: `${trip.from} to ${trip.to} expired after departure and is no longer active.`,
          tone: 'warning',
        }),
      ),
    ];
    pushNotifications(createdNotifications);

    if (backendMode === 'firebase') {
      void commitMarketplaceChanges({
        rideOfferIdsToDelete: staleOffers.map((offer) => offer.id),
        tripsToUpsert: nextTrips.filter((trip, index) => trip !== trips[index]),
        notificationsToUpsert: createdNotifications,
      });
    }
  }, [pushNotifications, rideOffers, timeCursor, trips]);

  const applyProfileCascade = useCallback(
    (currentUser: User, nextUser: User) => {
      if (currentUser.role === 'passenger') {
        setTrips((current) =>
          current.map((trip) =>
            trip.passengerId === currentUser.name
              ? {
                  ...trip,
                  passengerId: nextUser.name,
                  passengerMobile: nextUser.mobile,
                }
              : trip,
          ),
        );
      }

      if (currentUser.role === 'owner') {
        setRideOffers((current) =>
          current.map((offer) =>
            offer.driverId === currentUser.mobile
              ? {
                  ...offer,
                  driverId: nextUser.mobile,
                  driverName: nextUser.name,
                  driverImage: nextUser.vehicleImage || nextUser.avatar || offer.driverImage,
                  vehicleNo: nextUser.vehicleNo || offer.vehicleNo,
                  vehicleType: nextUser.vehicleType || offer.vehicleType,
                }
              : offer,
          ),
        );

        setTrips((current) =>
          current.map((trip) =>
            trip.driverId === currentUser.mobile || trip.driverName === currentUser.name
              ? {
                  ...trip,
                  driverId: nextUser.mobile,
                  driverName: nextUser.name,
                  driverImage: nextUser.vehicleImage || nextUser.avatar || trip.driverImage,
                  vehicleNo: nextUser.vehicleNo || trip.vehicleNo,
                  vehicleType: nextUser.vehicleType || trip.vehicleType,
                }
              : trip,
          ),
        );
      }

      setNotifications((current) =>
        current.map((item) =>
          item.userMobile === currentUser.mobile
            ? {
                ...item,
                userMobile: nextUser.mobile,
              }
            : item,
        ),
      );

      pushNotifications([
        buildNotification({
          audience: currentUser.role,
          userMobile: nextUser.mobile,
          title: currentUser.role === 'passenger' ? 'Passenger profile updated' : 'Driver profile updated',
          body:
            currentUser.role === 'passenger'
              ? 'Your passenger details and profile photo are now updated.'
              : 'Your driver details and vehicle photo are now updated.',
          tone: 'success',
        }),
      ]);
    },
    [pushNotifications],
  );

  const registerPassenger = useCallback(
    async (input: RegisterPassengerInput): Promise<AppActionResult> => {
      try {
        if (backendMode === 'local') {
          const mobile = normalizeMobile(input.mobile);
          const email = normalizeEmail(input.email);
          if (readLocalAccounts().some((account) => account.role === 'passenger' && (account.mobile === mobile || normalizeEmail(account.email || '') === email))) {
            return { ok: false, error: 'An account already exists with this email or mobile number.' };
          }

          const account: LocalAccount = {
            role: 'passenger',
            name: input.name.trim(),
            mobile,
            email,
            password: input.password,
            avatar: input.avatar,
          };

          upsertLocalAccount(account);
          setUser(localAccountToUser(account));
          return { ok: true };
        }

        const nextUser = await registerPassengerOnFirebase(input);
        setUser(nextUser);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: formatBackendError(error) };
      }
    },
    [],
  );

  const registerDriver = useCallback(
    async (input: RegisterDriverInput): Promise<AppActionResult> => {
      try {
        if (backendMode === 'local') {
          const mobile = normalizeMobile(input.mobile);
          const license = normalizeIdentifier(input.license);
          const vehicleNo = input.vehicleNo.trim().toUpperCase();

          if (
            readLocalAccounts().some(
              (account) =>
                account.role === 'owner' &&
                (account.mobile === mobile ||
                  normalizeIdentifier(account.license || '') === license ||
                  normalizeIdentifier(account.vehicleNo || '') === normalizeIdentifier(vehicleNo)),
            )
          ) {
            return { ok: false, error: 'A driver account already exists with this mobile, license, or vehicle plate.' };
          }

          const account: LocalAccount = {
            role: 'owner',
            name: input.name.trim(),
            mobile,
            license,
            vehicleNo,
            vehicleType: input.vehicleType,
            vehicleImage: input.vehicleImage,
            avatar: input.vehicleImage,
            password: input.password,
          };

          upsertLocalAccount(account);
          setUser(localAccountToUser(account));
          return { ok: true };
        }

        const nextUser = await registerDriverOnFirebase(input);
        setUser(nextUser);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: formatBackendError(error) };
      }
    },
    [],
  );

  const login = useCallback(
    async (input: LoginInput): Promise<AppActionResult> => {
      try {
        if (backendMode === 'local') {
          const fallbackRole =
            input.role === 'passenger' && normalizeMobile(input.identifier).length === 10 ? ('owner' as const) : input.role;
          const account = findLocalAccount(input.role, input.identifier) || (fallbackRole !== input.role ? findLocalAccount(fallbackRole, input.identifier) : undefined);
          if (!account || account.password !== input.password) {
            return { ok: false, error: 'That login is not correct. Please check your details and try again.' };
          }

          setUser(localAccountToUser(account));
          return { ok: true };
        }

        let nextUser: User;

        try {
          nextUser = await loginOnFirebase(input);
        } catch (error) {
          if (input.role === 'passenger' && normalizeMobile(input.identifier).length === 10) {
            nextUser = await loginOnFirebase({ role: 'owner', identifier: input.identifier, password: input.password });
          } else {
            throw error;
          }
        }

        setUser(nextUser);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: formatBackendError(error) };
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    if (backendMode === 'local') {
      setUser(null);
      return;
    }

    await logoutFromFirebase();
    setUser(null);
  }, []);

  const updateUserProfile = useCallback(
    async (updates: Partial<Omit<User, 'role'>>): Promise<AppActionResult> => {
      if (!user) {
        return { ok: false, error: 'No active user session was found.' };
      }

      try {
        let nextUser: User;

        if (backendMode === 'local') {
          nextUser = {
            ...user,
            ...updates,
          };

          setUser(nextUser);
          updateLocalAccount(user, nextUser);
        } else {
          nextUser = await updateFirebaseProfile(user, updates);
          setUser(nextUser);
        }

        applyProfileCascade(user, nextUser);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: formatBackendError(error) };
      }
    },
    [applyProfileCascade, user],
  );

  const publishRide = useCallback(
    async (offerData: Omit<RideOffer, 'id' | 'driverName' | 'driverId' | 'driverImage' | 'bookedSeats' | 'blockedSeats' | 'rating'>) => {
      if (!user || user.role !== 'owner') {
        return null;
      }

      const newOffer: RideOffer = {
        id: Date.now(),
        driverName: user.name,
        driverId: user.mobile,
        driverImage: user.vehicleImage || user.avatar,
        bookedSeats: [],
        blockedSeats: [],
        rating: 5,
        ...offerData,
      };

      const createdNotifications = [
        buildNotification({
          audience: 'owner',
          userMobile: user.mobile,
          offerId: newOffer.id,
          title: 'Route published successfully',
          body: `${newOffer.from} to ${newOffer.to} is now visible in the marketplace board.`,
          tone: 'success',
        }),
      ];

      if (backendMode === 'local') {
        setRideOffers((current) => [newOffer, ...current.map(normalizeRideOffer)]);
        pushNotifications(createdNotifications);
        return newOffer;
      }

      try {
        await commitMarketplaceChanges({
          rideOffersToUpsert: [newOffer],
          notificationsToUpsert: createdNotifications,
        });

        const confirmedOffer = await confirmRideOfferOnServer(newOffer.id);
        if (!confirmedOffer) {
          return null;
        }

        setRideOffers((current) => {
          const normalizedOffer = normalizeRideOffer(confirmedOffer);
          return [normalizedOffer, ...current.filter((offer) => offer.id !== normalizedOffer.id).map(normalizeRideOffer)];
        });
        pushNotifications(createdNotifications);
        return confirmedOffer;
      } catch {
        return null;
      }
    },
    [pushNotifications, user],
  );

  const deleteRide = useCallback(
    (offerId: number) => {
      if (!user || user.role !== 'owner') {
        return false;
      }

      const deletedOffer = rideOffers.find((offer) => offer.id === offerId && offer.driverId === user.mobile);

      if (!deletedOffer) {
        return false;
      }

      const nextRideOffers = rideOffers.filter((offer) => offer.id !== offerId);
      const updatedTrips = trips.map((trip) => {
        if (trip.offerId !== offerId || trip.status === 'COMPLETED' || trip.status === 'CANCELLED') {
          return trip;
        }

        return {
          ...trip,
          status: 'CANCELLED' as TripStatus,
        };
      });
      const changedTrips = updatedTrips.filter((trip, index) => trip !== trips[index]);
      const cancelledBookings = changedTrips.length;

      setRideOffers(nextRideOffers);
      setTrips(updatedTrips);

      const createdNotifications = [
        buildNotification({
          audience: 'owner',
          userMobile: user.mobile,
          offerId,
          title: 'Ride deleted from marketplace',
          body:
            cancelledBookings > 0
              ? `${deletedOffer.from} to ${deletedOffer.to} was removed and ${cancelledBookings} booking${cancelledBookings === 1 ? '' : 's'} were cancelled.`
              : `${deletedOffer.from} to ${deletedOffer.to} was removed from the marketplace board.`,
          tone: 'warning',
        }),
        ...changedTrips.map((trip) =>
          buildNotification({
            audience: 'passenger',
            userMobile: trip.passengerMobile,
            tripId: trip.id,
            offerId: trip.offerId,
            title: 'Ride removed by driver',
            body: `${trip.from} to ${trip.to} was removed by the driver and your booking is now cancelled.`,
            tone: 'warning',
          }),
        ),
      ];
      pushNotifications(createdNotifications);

      if (backendMode === 'firebase') {
        void commitMarketplaceChanges({
          rideOfferIdsToDelete: [offerId],
          tripsToUpsert: changedTrips,
          notificationsToUpsert: createdNotifications,
        });
      }

      return true;
    },
    [pushNotifications, rideOffers, trips, user],
  );

  const bookTrip = useCallback(
    async (tripDetails: BookTripDetails, offerId?: number) => {
      if (!user || user.role !== 'passenger') {
        return null;
      }

      const offer = offerId ? rideOffers.find((item) => item.id === offerId) : undefined;
      if (offer && isOfferExpired(offer)) {
        return null;
      }

      const unavailableSeats = new Set([...(offer?.bookedSeats || []), ...(offer?.blockedSeats || [])]);
      if (tripDetails.seats.some((seat) => unavailableSeats.has(seat))) {
        return null;
      }

      const newTrip: Trip = {
        id: Date.now(),
        ...tripDetails,
        status: 'BOOKED',
        passengerId: user.name,
        passengerMobile: user.mobile,
        driverName: tripDetails.driverName || offer?.driverName || 'Assigned Driver',
        driverId: tripDetails.driverId || offer?.driverId,
        driverImage: tripDetails.driverImage || offer?.driverImage,
        vehicleNo: tripDetails.vehicleNo || offer?.vehicleNo || 'JK-XX-TEMP',
        messages: [],
        offerId,
        createdAt: Date.now(),
      };

      const nextTrips = [newTrip, ...trips];
      let nextRideOffers = rideOffers;
      if (offerId) {
        nextRideOffers = rideOffers.map((item) =>
          item.id === offerId ? { ...item, bookedSeats: [...item.bookedSeats, ...tripDetails.seats].sort((a, b) => a - b) } : item,
        );
      }

      const createdNotifications = [
        buildNotification({
          audience: 'passenger',
          userMobile: user.mobile,
          tripId: newTrip.id,
          title: 'Ride secured',
          body: `${newTrip.from} to ${newTrip.to} is confirmed for seats ${newTrip.seats.join(', ')}.`,
          tone: 'success',
        }),
        buildNotification({
          audience: 'owner',
          userMobile: offer?.driverId,
          tripId: newTrip.id,
          offerId,
          title: 'New booking request received',
          body: `${user.name} selected seats ${newTrip.seats.join(', ')} for ${newTrip.from} to ${newTrip.to}.`,
          tone: 'info',
        }),
      ];

      if (backendMode === 'local') {
        setTrips(nextTrips);
        if (offerId) {
          setRideOffers(nextRideOffers);
        }
        pushNotifications(createdNotifications);
        return newTrip;
      }

      try {
        await commitMarketplaceChanges({
          tripsToUpsert: [newTrip],
          rideOffersToUpsert: offerId ? nextRideOffers.filter((item) => item.id === offerId) : [],
          notificationsToUpsert: createdNotifications,
        });

        setTrips(nextTrips);
        if (offerId) {
          setRideOffers(nextRideOffers);
        }
        pushNotifications(createdNotifications);
        return newTrip;
      } catch {
        return null;
      }
    },
    [pushNotifications, rideOffers, trips, user],
  );

  const cancelTrip = useCallback(
    async (tripId: number) => {
      if (!user || user.role !== 'passenger') {
        return false;
      }

      const targetTrip = trips.find((trip) => trip.id === tripId);
      const linkedOffer = rideOffers.find((offer) => offer.id === targetTrip?.offerId);
      const belongsToPassenger = targetTrip ? (targetTrip.passengerMobile ? targetTrip.passengerMobile === user.mobile : targetTrip.passengerId === user.name) : false;

      if (!targetTrip || !belongsToPassenger || targetTrip.status === 'COMPLETED' || targetTrip.status === 'CANCELLED') {
        return false;
      }

      const cancelledTrip: Trip = { ...targetTrip, status: 'CANCELLED' };
      const nextTrips = trips.map((trip) => (trip.id === tripId ? cancelledTrip : trip));
      let nextRideOffers = rideOffers;

      if (typeof cancelledTrip.offerId === 'number') {
        nextRideOffers = rideOffers.map((offer) =>
          offer.id === cancelledTrip.offerId
            ? { ...offer, bookedSeats: offer.bookedSeats.filter((seat) => !cancelledTrip.seats.includes(seat)) }
            : offer,
        );
      }

      const createdNotifications = [
        buildNotification({
          audience: 'passenger',
          userMobile: user.mobile,
          tripId,
          offerId: cancelledTrip.offerId,
          title: 'Booking cancelled',
          body: `${cancelledTrip.from} to ${cancelledTrip.to} has been cancelled and your seat was released back to the marketplace.`,
          tone: 'warning',
        }),
        buildNotification({
          audience: 'owner',
          userMobile: linkedOffer?.driverId,
          tripId,
          offerId: cancelledTrip.offerId,
          title: 'Passenger cancelled a booking',
          body: `${user.name} cancelled seat ${cancelledTrip.seats.join(', ')} for ${cancelledTrip.from} to ${cancelledTrip.to}.`,
          tone: 'warning',
        }),
      ];

      if (backendMode === 'local') {
        setTrips(nextTrips);
        if (typeof cancelledTrip.offerId === 'number') {
          setRideOffers(nextRideOffers);
        }
        pushNotifications(createdNotifications);
        return true;
      }

      try {
        await commitMarketplaceChanges({
          tripsToUpsert: [cancelledTrip],
          rideOffersToUpsert:
            typeof cancelledTrip.offerId === 'number' ? nextRideOffers.filter((offer) => offer.id === cancelledTrip.offerId) : [],
          notificationsToUpsert: createdNotifications,
        });

        setTrips(nextTrips);
        if (typeof cancelledTrip.offerId === 'number') {
          setRideOffers(nextRideOffers);
        }
        pushNotifications(createdNotifications);
        return true;
      } catch {
        return false;
      }
    },
    [pushNotifications, rideOffers, trips, user],
  );

  const updateTripStatus = useCallback(
    async (tripId: number, status: TripStatus) => {
      const targetTrip = trips.find((trip) => trip.id === tripId);
      if (!targetTrip) {
        return false;
      }

      const shouldCascade = typeof targetTrip.offerId === 'number';
      const offerDetails =
        typeof targetTrip.offerId === 'number' ? rideOffers.find((offer) => offer.id === targetTrip.offerId) : undefined;
      const nextTrips = trips.map((trip) => {
        const sameRide = shouldCascade ? trip.offerId === targetTrip.offerId : trip.id === tripId;
        if (!sameRide || trip.status === 'CANCELLED' || (trip.status === 'COMPLETED' && status !== 'COMPLETED')) {
          return trip;
        }

        return trip.status === status ? trip : { ...trip, status };
      });
      const updatedTrips = nextTrips.filter((trip, index) => trip !== trips[index]);
      const nextRideOffers =
        status === 'COMPLETED' && typeof targetTrip.offerId === 'number'
          ? rideOffers.filter((offer) => offer.id !== targetTrip.offerId)
          : rideOffers;

      const copy =
        status === 'EN_ROUTE'
          ? 'Your driver has started the journey and is now en route.'
          : status === 'ARRIVED'
            ? 'The ride has arrived at the pickup location.'
            : status === 'COMPLETED'
              ? 'The ride has been marked complete. You can now rate the driver.'
              : 'Trip status changed.';

      const createdNotifications = [
        ...updatedTrips.map((trip) =>
          buildNotification({
            audience: 'passenger',
            userMobile: trip.passengerMobile,
            tripId: trip.id,
            offerId: trip.offerId,
            title: `Trip update: ${status.replace('_', ' ')}`,
            body: copy,
            tone: status === 'COMPLETED' ? 'success' : 'info',
          }),
        ),
        buildNotification({
          audience: 'owner',
          userMobile: offerDetails?.driverId,
          tripId,
          offerId: targetTrip.offerId,
          title: status === 'COMPLETED' ? 'Ride completed and closed' : `Ride status: ${status.replace('_', ' ')}`,
          body:
            status === 'COMPLETED'
              ? `${targetTrip.from} to ${targetTrip.to} moved to completed and was removed from the marketplace board.`
              : `${targetTrip.from} to ${targetTrip.to} is now marked ${status.replace('_', ' ')}.`,
          tone: status === 'COMPLETED' ? 'success' : 'info',
        }),
      ];

      if (backendMode === 'local') {
        setTrips(nextTrips);
        if (nextRideOffers !== rideOffers) {
          setRideOffers(nextRideOffers);
        }
        pushNotifications(createdNotifications);
        return true;
      }

      try {
        await commitMarketplaceChanges({
          tripsToUpsert: updatedTrips,
          rideOfferIdsToDelete: status === 'COMPLETED' && typeof targetTrip.offerId === 'number' ? [targetTrip.offerId] : [],
          notificationsToUpsert: createdNotifications,
        });

        setTrips(nextTrips);
        if (nextRideOffers !== rideOffers) {
          setRideOffers(nextRideOffers);
        }
        pushNotifications(createdNotifications);
        return true;
      } catch {
        return false;
      }
    },
    [pushNotifications, rideOffers, trips],
  );

  const sendMessage = useCallback(
    (tripId: number, text: string) => {
      if (!user) {
        return;
      }

      const newMessage: ChatMessage = {
        id: `${Date.now()}-${Math.random()}`,
        senderId: user.name,
        text,
        timestamp: Date.now(),
      };

      const nextTrips = trips.map((trip) => (trip.id === tripId ? { ...trip, messages: [...(trip.messages || []), newMessage] } : trip));
      const updatedTrip = nextTrips.find((trip) => trip.id === tripId);

      setTrips(nextTrips);

      if (backendMode === 'firebase' && updatedTrip) {
        void commitMarketplaceChanges({
          tripsToUpsert: [updatedTrip],
        });
      }
    },
    [trips, user],
  );

  const rateTrip = useCallback(
    (tripId: number, rating: number) => {
      if (!user || user.role !== 'passenger' || rating < 1 || rating > 5) {
        return;
      }

      let ratedTrip: Trip | undefined;
      let driverAverageRating: number | undefined;
      let driverReviewCount = 0;

      const nextTrips = trips.map((trip) => {
        if (trip.id !== tripId || trip.status !== 'COMPLETED') {
          return trip;
        }

        ratedTrip = { ...trip, userRating: rating };
        return ratedTrip;
      });

      if (!ratedTrip) {
        return;
      }

      const ratings = nextTrips
        .filter(
          (trip) =>
            trip.driverName === ratedTrip?.driverName && trip.status === 'COMPLETED' && typeof trip.userRating === 'number' && trip.userRating >= 1,
        )
        .map((trip) => trip.userRating as number);

      if (ratings.length > 0) {
        driverReviewCount = ratings.length;
        driverAverageRating = Number((ratings.reduce((sum, item) => sum + item, 0) / ratings.length).toFixed(1));
      }

      setTrips(nextTrips);

      const nextRideOffers =
        typeof driverAverageRating === 'number'
          ? rideOffers.map((offer) =>
              offer.driverId === ratedTrip?.driverId || offer.driverName === ratedTrip?.driverName
                ? { ...offer, rating: driverAverageRating as number }
                : offer,
            )
          : rideOffers;

      if (nextRideOffers !== rideOffers) {
        setRideOffers(nextRideOffers);
      }

      const createdNotifications = [
        buildNotification({
          audience: 'passenger',
          userMobile: user.mobile,
          tripId,
          title: 'Feedback saved',
          body: `You rated ${ratedTrip.driverName} ${rating} star${rating === 1 ? '' : 's'}.`,
          tone: 'success',
        }),
        buildNotification({
          audience: 'owner',
          tripId,
          userMobile: ratedTrip.driverId,
          title: 'New passenger feedback',
          body:
            driverReviewCount > 0 && typeof driverAverageRating === 'number'
              ? `${user.name} rated your completed ride ${rating} stars. Live average: ${driverAverageRating.toFixed(1)} from ${driverReviewCount} review${driverReviewCount === 1 ? '' : 's'}.`
              : `${user.name} rated your completed ride ${rating} stars.`,
          tone: 'info',
        }),
      ];
      pushNotifications(createdNotifications);

      if (backendMode === 'firebase') {
        void commitMarketplaceChanges({
          tripsToUpsert: [ratedTrip],
          rideOffersToUpsert:
            typeof driverAverageRating === 'number'
              ? nextRideOffers.filter((offer) => offer.driverId === ratedTrip?.driverId || offer.driverName === ratedTrip?.driverName)
              : [],
          notificationsToUpsert: createdNotifications,
        });
      }
    },
    [pushNotifications, rideOffers, trips, user],
  );

  const toggleSeatBlock = useCallback(
    (offerId: number, seatNumber: number) => {
      if (!user || user.role !== 'owner') {
        return;
      }

      let changed = false;
      let becameBlocked = false;
      let updatedOffer: RideOffer | undefined;

      const nextRideOffers = rideOffers.map((offer) => {
        if (offer.id !== offerId || offer.driverId !== user.mobile) {
          return offer;
        }

        if (offer.bookedSeats.includes(seatNumber)) {
          return offer;
        }

        changed = true;
        becameBlocked = !offer.blockedSeats.includes(seatNumber);
        const nextBlocked = offer.blockedSeats.includes(seatNumber)
          ? offer.blockedSeats.filter((seat) => seat !== seatNumber)
          : [...offer.blockedSeats, seatNumber].sort((left, right) => left - right);

        updatedOffer = { ...offer, blockedSeats: nextBlocked };
        return updatedOffer;
      });

      if (changed) {
        setRideOffers(nextRideOffers);
      }

      if (changed && updatedOffer) {
        const createdNotifications = [
          buildNotification({
            audience: 'owner',
            userMobile: user.mobile,
            offerId,
            title: becameBlocked ? 'Seat reserved for personal use' : 'Seat reopened for booking',
            body: `Seat ${seatNumber} on ${updatedOffer.from} to ${updatedOffer.to} has been ${becameBlocked ? 'blocked' : 'reopened'}.`,
            tone: becameBlocked ? 'warning' : 'success',
          }),
        ];
        pushNotifications(createdNotifications);

        if (backendMode === 'firebase') {
          void commitMarketplaceChanges({
            rideOffersToUpsert: [updatedOffer],
            notificationsToUpsert: createdNotifications,
          });
        }
      }
    },
    [pushNotifications, rideOffers, user],
  );

  const clearNotifications = useCallback(() => {
    if (!user) {
      setNotifications([]);
      return;
    }

    const removableIds = notifications
      .filter((item) => item.audience !== 'all' && item.userMobile === user.mobile)
      .map((item) => item.id);

    setNotifications((current) =>
      current.filter((item) => {
        if (item.audience === 'all') {
          return false;
        }

        return item.userMobile !== user.mobile;
      }),
    );

    if (backendMode === 'firebase' && removableIds.length > 0) {
      void commitMarketplaceChanges({
        notificationIdsToDelete: removableIds,
      });
    }
  }, [notifications, user]);

  const value = useMemo(
    () => ({
      backendMode,
      sessionReady,
      user,
      trips,
      rideOffers,
      notifications,
      registerPassenger,
      registerDriver,
      login,
      logout,
      updateUserProfile,
      bookTrip,
      cancelTrip,
      publishRide,
      deleteRide,
      updateTripStatus,
      sendMessage,
      rateTrip,
      toggleSeatBlock,
      clearNotifications,
    }),
    [
      sessionReady,
      user,
      trips,
      rideOffers,
      notifications,
      registerPassenger,
      registerDriver,
      login,
      logout,
      updateUserProfile,
      bookTrip,
      cancelTrip,
      publishRide,
      deleteRide,
      updateTripStatus,
      sendMessage,
      rateTrip,
      toggleSeatBlock,
      clearNotifications,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
