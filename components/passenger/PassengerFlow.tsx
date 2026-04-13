import React, { useEffect, useMemo, useState } from 'react';
import { CITIES, DESTINATION_IMAGES, VEHICLES } from '../../constants';
import { useApp } from '../../context/AppContext';
import { AppNotification, RideOffer, Trip } from '../../types';
import { BrandLockup } from '../common/Brand';
import type { ChangeEvent } from 'react';

type PassengerView = 'home' | 'market' | 'seats' | 'ticket' | 'bookings' | 'profile' | 'editProfile' | 'alerts';
type BookingTab = 'upcoming' | 'past';

type SearchDraft = {
  from: string;
  to: string;
  date: string;
};

const todayIso = new Date().toISOString().split('T')[0];
const tomorrowIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];
const passengerThemeKey = 'ladakh-connect:v2:passenger-theme';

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

const formatShortDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

const formatFilterDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
  });

const buildRows = (layout: number[]) => {
  let seatCounter = 1;
  return layout.map((count) =>
    Array.from({ length: count }, () => {
      const current = seatCounter;
      seatCounter += 1;
      return current;
    }),
  );
};

const getSeatLabel = (seat: number, layout: number[]) => {
  let counter = 1;
  for (let rowIndex = 0; rowIndex < layout.length; rowIndex += 1) {
    const row = layout[rowIndex];
    for (let colIndex = 0; colIndex < row; colIndex += 1) {
      if (counter === seat) {
        return `${String.fromCharCode(65 + rowIndex)}${colIndex + 1}`;
      }
      counter += 1;
    }
  }
  return `S${seat}`;
};

const describeSeat = (label: string) => {
  if (label.startsWith('A')) return `${label} • Front`;
  if (label.startsWith('B')) return `${label} • Middle`;
  return `${label} • Rear`;
};

const fileToDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Unable to read image.'));
    reader.readAsDataURL(file);
  });

const notificationTone = (tone: AppNotification['tone']) => {
  if (tone === 'success') return { accent: '#00F5D4', icon: 'check_circle', title: 'Confirmed' };
  if (tone === 'warning') return { accent: '#F15BB5', icon: 'warning', title: 'System Alert' };
  if (tone === 'promo') return { accent: '#F15BB5', icon: 'local_offer', title: 'Promo' };
  if (tone === 'primary') return { accent: '#9B5DE5', icon: 'hail', title: 'Driver Arriving' };
  return { accent: '#0ebdfc', icon: 'info', title: 'Update' };
};

const rideAccent = (index: number) => {
  const palette = [
    { shadow: 'shadow-[8px_8px_0_0_#00BBF9]', accent: 'text-secondary', badge: 'text-tertiary bg-tertiary/10', availability: 'text-secondary', dots: 'bg-secondary shadow-[0_0_8px_#00BBF9]' },
    { shadow: 'shadow-[8px_8px_0_0_#F15BB5]', accent: 'text-tertiary', badge: 'text-secondary bg-secondary/10', availability: 'text-tertiary', dots: 'bg-tertiary shadow-[0_0_8px_#F15BB5]' },
    { shadow: 'shadow-[8px_8px_0_0_#9B5DE5]', accent: 'text-primary', badge: 'text-[#F15BB5] bg-[#F15BB5]/10', availability: 'text-primary', dots: 'bg-primary shadow-[0_0_8px_#9B5DE5]' },
  ];

  return palette[index % palette.length];
};

const shareText = async (title: string, text: string) => {
  if (typeof navigator !== 'undefined' && navigator.share) {
    await navigator.share({ title, text });
    return;
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    alert('Trip details copied to your clipboard.');
    return;
  }

  alert(text);
};

const AvatarBubble: React.FC<{
  src?: string;
  size?: string;
  borderClass?: string;
  icon?: string;
}> = ({ src, size = 'h-10 w-10', borderClass = 'border-primary', icon = 'person' }) => (
  <div className={`overflow-hidden rounded-full border-2 ${borderClass} ${size} bg-surface-container-high`}>
    {src ? (
      <img alt="Profile" className="h-full w-full object-cover" src={src} />
    ) : (
      <div className="flex h-full w-full items-center justify-center">
        <span className="material-symbols-outlined text-on-surface-variant">{icon}</span>
      </div>
    )}
  </div>
);

const MonoToggleButton: React.FC<{ onClick: () => void; ariaLabel: string; checked: boolean }> = ({ onClick, ariaLabel, checked }) => (
  <button
    aria-label={ariaLabel}
    aria-pressed={checked}
    className={`relative flex h-11 w-[68px] items-center rounded-full border px-1 transition-all active:translate-y-[2px] ${
      checked
        ? 'border-black/50 bg-[#0b0b0b] shadow-[0_7px_0_0_#272727] active:shadow-[0_3px_0_0_#272727]'
        : 'border-white/20 bg-white shadow-[0_7px_0_0_#4c4c4c] active:shadow-[0_3px_0_0_#4c4c4c]'
    }`}
    onClick={onClick}
    type="button"
  >
    <div
      className={`absolute inset-y-1 left-1 w-9 rounded-full transition-transform duration-200 ${
        checked ? 'translate-x-[23px] bg-white' : 'translate-x-0 bg-[#0b0b0b]'
      }`}
    />
    <div className="relative z-10 flex w-full items-center justify-between px-2">
      <span className={`material-symbols-outlined text-[17px] ${checked ? 'text-white/55' : 'text-white'}`}>dark_mode</span>
      <span className={`material-symbols-outlined text-[17px] ${checked ? 'text-black' : 'text-black/45'}`}>light_mode</span>
    </div>
  </button>
);

export const PassengerFlow: React.FC = () => {
  const { user, rideOffers, trips, notifications, bookTrip, cancelTrip, rateTrip, clearNotifications, logout, updateUserProfile } = useApp();
  const [view, setView] = useState<PassengerView>('home');
  const [searchDraft, setSearchDraft] = useState<SearchDraft>({ from: 'Leh', to: 'Nubra', date: tomorrowIso });
  const [routeFilter, setRouteFilter] = useState('All Routes');
  const [dateFilter, setDateFilter] = useState('All Dates');
  const [selectedRideId, setSelectedRideId] = useState<number | null>(null);
  const [selectedSeat, setSelectedSeat] = useState<number | null>(null);
  const [bookingTab, setBookingTab] = useState<BookingTab>('upcoming');
  const [ticketTripId, setTicketTripId] = useState<number | null>(null);
  const [editName, setEditName] = useState(user?.name || '');
  const [editMobile, setEditMobile] = useState(user?.mobile || '');
  const [editAvatar, setEditAvatar] = useState(user?.avatar || '');
  const [isLightMode, setIsLightMode] = useState(() => {
    if (typeof window === 'undefined') {
      return false;
    }
    return window.localStorage.getItem(passengerThemeKey) === 'light';
  });
  const [clock, setClock] = useState(() => Date.now());
  const passengerAvatar = user?.avatar;

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(passengerThemeKey, isLightMode ? 'light' : 'dark');
    }
  }, [isLightMode]);

  const passengerTrips = useMemo(() => trips.filter((trip) => trip.passengerId === user?.name), [trips, user?.name]);
  const activeRideOffers = useMemo(
    () => rideOffers.filter((offer) => parseDeparture(offer.date, offer.time).getTime() >= clock),
    [clock, rideOffers],
  );
  const notificationsForPassenger = useMemo(
    () =>
      notifications.filter((item) => item.audience === 'all' || (item.audience === 'passenger' && (!item.userMobile || item.userMobile === user?.mobile))),
    [notifications, user?.mobile],
  );
  const driverRatingMap = useMemo(() => {
    const aggregates = new Map<string, { sum: number; count: number }>();

    trips.forEach((trip) => {
      if (trip.status !== 'COMPLETED' || typeof trip.userRating !== 'number' || trip.userRating < 1) {
        return;
      }

      const current = aggregates.get(trip.driverName) || { sum: 0, count: 0 };
      aggregates.set(trip.driverName, {
        sum: current.sum + trip.userRating,
        count: current.count + 1,
      });
    });

    return new Map(
      Array.from(aggregates.entries()).map(([driverName, summary]) => [
        driverName,
        {
          average: Number((summary.sum / summary.count).toFixed(1)),
          count: summary.count,
        },
      ]),
    );
  }, [trips]);

  const routeChips = useMemo(
    () => ['All Routes', ...Array.from(new Set(activeRideOffers.map((offer) => `${offer.from} → ${offer.to}`)))],
    [activeRideOffers],
  );

  const dateChips = useMemo(() => {
    const dates = new Set<string>();

    if (searchDraft.date) {
      dates.add(searchDraft.date);
    }

    if (dateFilter !== 'All Dates') {
      dates.add(dateFilter);
    }

    activeRideOffers
      .map((offer) => offer.date)
      .sort((left, right) => left.localeCompare(right))
      .forEach((date) => dates.add(date));

    return ['All Dates', ...Array.from(dates).sort((left, right) => left.localeCompare(right))];
  }, [activeRideOffers, dateFilter, searchDraft.date]);

  const filteredOffers = useMemo(() => {
    const sorted = [...activeRideOffers].sort(
      (left, right) => parseDeparture(left.date, left.time).getTime() - parseDeparture(right.date, right.time).getTime(),
    );

    let visible = sorted;

    if (routeFilter !== 'All Routes') {
      visible = visible.filter((offer) => `${offer.from} → ${offer.to}` === routeFilter);
    }

    if (dateFilter !== 'All Dates') {
      visible = visible.filter((offer) => offer.date === dateFilter);
    }

    return visible;
  }, [activeRideOffers, dateFilter, routeFilter]);

  const selectedRide = useMemo(() => rideOffers.find((offer) => offer.id === selectedRideId) || null, [rideOffers, selectedRideId]);
  const selectedVehicle = useMemo(() => VEHICLES.find((vehicle) => vehicle.type === selectedRide?.vehicleType) || VEHICLES[0], [selectedRide?.vehicleType]);
  const seatRows = useMemo(() => buildRows(selectedVehicle.layout), [selectedVehicle.layout]);

  const upcomingTrips = useMemo(
    () => passengerTrips.filter((trip) => trip.status !== 'COMPLETED' && trip.status !== 'CANCELLED'),
    [passengerTrips],
  );
  const pastTrips = useMemo(
    () => passengerTrips.filter((trip) => trip.status === 'COMPLETED' || trip.status === 'CANCELLED'),
    [passengerTrips],
  );
  const visibleTrips = bookingTab === 'upcoming' ? upcomingTrips : pastTrips;
  const activeTicket = passengerTrips.find((trip) => trip.id === ticketTripId) || null;
  const activeTicketOffer = rideOffers.find((offer) => offer.id === activeTicket?.offerId) || null;
  const unratedCompletedTrips = useMemo(
    () => passengerTrips.filter((trip) => trip.status === 'COMPLETED' && !trip.userRating),
    [passengerTrips],
  );

  useEffect(() => {
    if (!ticketTripId && passengerTrips.length > 0) {
      setTicketTripId(passengerTrips[0].id);
    }
  }, [passengerTrips, ticketTripId]);

  useEffect(() => {
    setEditName(user?.name || '');
    setEditMobile(user?.mobile || '');
    setEditAvatar(user?.avatar || '');
  }, [user?.avatar, user?.mobile, user?.name]);

  const suggestedDateForRoute = (from: string, to: string) =>
    activeRideOffers.find((offer) => offer.from === from && offer.to === to)?.date || searchDraft.date || todayIso;

  const loadPassengerAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (!file.type.startsWith('image/')) {
      alert('Please choose an image file.');
      event.target.value = '';
      return;
    }

    try {
      setEditAvatar(await fileToDataUrl(file));
    } catch {
      alert('That image could not be loaded. Please try another one.');
    } finally {
      event.target.value = '';
    }
  };

  const savePassengerProfile = async () => {
    const name = editName.trim();
    const mobile = editMobile.trim();

    if (!name || mobile.length < 10) {
      alert('Enter your name and a valid mobile number.');
      return;
    }

    const result = await updateUserProfile({
      name,
      mobile,
      avatar: editAvatar || undefined,
    });
    if (!result.ok) {
      alert(result.error || 'Your profile could not be saved right now.');
      return;
    }
    setView('profile');
  };

  const canCancelPassengerTrip = (trip: Trip) => trip.status !== 'COMPLETED' && trip.status !== 'CANCELLED';

  const handleCancelBooking = async (trip: Trip) => {
    const confirmed =
      typeof window === 'undefined'
        ? true
        : window.confirm(`Cancel your booking for ${trip.from} to ${trip.to} on ${formatShortDate(trip.date)}?`);

    if (!confirmed) {
      return;
    }

    const cancelled = await cancelTrip(trip.id);
    if (!cancelled) {
      alert('This booking can no longer be cancelled.');
      return;
    }

    if (ticketTripId === trip.id) {
      const nextTrip = passengerTrips.find((item) => item.id !== trip.id && item.status !== 'CANCELLED') || null;
      setTicketTripId(nextTrip?.id || null);
      setView('bookings');
    }
  };

  const openSearchResults = () => {
    const routeMatches = [...activeRideOffers]
      .filter((offer) => offer.from === searchDraft.from && offer.to === searchDraft.to)
      .sort((left, right) => parseDeparture(left.date, left.time).getTime() - parseDeparture(right.date, right.time).getTime());
    const exactMatchExists = routeMatches.some((offer) => offer.date === searchDraft.date);
    const resolvedDate = exactMatchExists ? searchDraft.date : routeMatches[0]?.date || searchDraft.date;

    setSearchDraft((current) => ({ ...current, date: resolvedDate }));
    setRouteFilter(`${searchDraft.from} → ${searchDraft.to}`);
    setDateFilter(resolvedDate || 'All Dates');
    setView('market');
  };

  const getDriverRating = (driverName: string, fallback = 4.9) => {
    const summary = driverRatingMap.get(driverName);
    return {
      average: summary?.average ?? fallback,
      count: summary?.count ?? 0,
    };
  };

  const FeedbackStars = ({
    trip,
    compact = false,
  }: {
    trip: Trip;
    compact?: boolean;
  }) => {
    const currentRating = trip.userRating || 0;

    return (
      <div className={`rounded-[1.4rem] border border-white/6 bg-surface-container-highest/80 ${compact ? 'p-4' : 'p-5'}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-label text-[10px] font-bold uppercase tracking-widest text-secondary">
              {currentRating > 0 ? 'Your Feedback' : 'Rate Your Driver'}
            </p>
            <p className="mt-1 text-sm text-on-surface-variant">
              {currentRating > 0 ? 'Tap a different star if you want to update your rating.' : 'Share your ride experience with a 1 to 5 star rating.'}
            </p>
          </div>
          <div className="rounded-full bg-surface-container-low px-3 py-1 font-label text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">
            Completed Ride
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          {Array.from({ length: 5 }, (_, index) => {
            const star = index + 1;
            const filled = star <= currentRating;

            return (
              <button
                key={`${trip.id}-rating-${star}`}
                type="button"
                aria-label={`Rate ${star} stars for ${trip.from} to ${trip.to}`}
                onClick={() => rateTrip(trip.id, star)}
                className={`flex ${compact ? 'h-10 w-10' : 'h-12 w-12'} items-center justify-center rounded-full transition-transform active:scale-95 ${
                  filled ? 'bg-[#FEE440] text-black shadow-[0_6px_0_0_#8a7a00]' : 'bg-surface-container-low text-on-surface-variant shadow-[0_4px_0_0_#1f2020]'
                }`}
              >
                <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
                  star
                </span>
              </button>
            );
          })}
        </div>

        <p className="mt-3 text-xs font-bold uppercase tracking-widest text-on-surface-variant">
          {currentRating > 0 ? `${currentRating} of 5 stars submitted` : 'No rating submitted yet'}
        </p>
      </div>
    );
  };

  const openRide = (offer: RideOffer) => {
    setSelectedRideId(offer.id);
    setSelectedSeat(null);
    setView('seats');
  };

  const confirmSeat = async () => {
    if (!selectedRide || selectedSeat === null) return;

    const newTrip = await bookTrip(
      {
        from: selectedRide.from,
        to: selectedRide.to,
        date: selectedRide.date,
        seats: [selectedSeat],
        vehicleType: selectedRide.vehicleType,
        driverName: selectedRide.driverName,
        vehicleNo: selectedRide.vehicleNo,
      },
      selectedRide.id,
    );

    if (!newTrip) {
      alert('That seat is no longer available. Please choose another one.');
      return;
    }

    setTicketTripId(newTrip.id);
    setView('ticket');
  };

  const shareTripTicket = async (trip: Trip) => {
    const ticketVehicle = VEHICLES.find((vehicle) => vehicle.type === trip.vehicleType) || VEHICLES[0];
    const seatLabel = getSeatLabel(trip.seats[0], ticketVehicle.layout);
    await shareText(
      'Ladakh Connect Ticket',
      `Ladakh Connect\n${trip.from} → ${trip.to}\nDate: ${formatShortDate(trip.date)}\nSeat: ${describeSeat(seatLabel)}\nVehicle: ${trip.vehicleType}\nDriver: ${trip.driverName}`,
    );
  };

  const downloadTicket = () => {
    if (!activeTicket) return;
    void shareTripTicket(activeTicket);
  };

  const PassengerBottomNav = ({ active }: { active: 'home' | 'market' | 'bookings' | 'profile' }) => {
    const items = [
      { id: 'home' as const, label: 'HOME', icon: 'home', target: 'home' as PassengerView },
      { id: 'market' as const, label: 'SEARCH', icon: 'search', target: 'market' as PassengerView },
      { id: 'bookings' as const, label: 'BOOKINGS', icon: active === 'market' ? 'airplane_ticket' : 'directions_car', target: 'bookings' as PassengerView },
      { id: 'profile' as const, label: 'PROFILE', icon: 'person', target: 'profile' as PassengerView },
    ];

    return (
      <nav
        className="fixed bottom-3 left-1/2 z-50 w-[calc(100%-1rem)] max-w-md -translate-x-1/2 rounded-[2.6rem] border border-white/5 bg-[#121212]/96 shadow-[0_-10px_30px_rgba(0,0,0,0.38)] backdrop-blur-md"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="flex h-20 items-center justify-around px-3 sm:h-24 sm:px-4">
          {items.map((item) => {
            const isActive = item.id === active;
            return (
              <button
                key={item.id}
                onClick={() => setView(item.target)}
                className={`flex min-w-0 flex-col items-center justify-center px-3 py-2 transition-all duration-150 active:scale-90 sm:px-6 ${
                  isActive ? 'rounded-full bg-[#9B5DE5] text-white shadow-[0_6px_0_0_#6f3bc0]' : 'text-white/40 hover:text-[#00BBF9]'
                }`}
              >
                <span className="material-symbols-outlined" style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}>
                  {item.icon}
                </span>
                <span className="mt-1 font-headline text-[10px] font-bold uppercase tracking-widest">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  };

  const HomeView = () => {
    const matchedSearchOffers = activeRideOffers.filter(
      (offer) => offer.from === searchDraft.from && offer.to === searchDraft.to && offer.date === searchDraft.date,
    );
    const availableSeatPreview = matchedSearchOffers.reduce(
      (sum, offer) => sum + Math.max(0, offer.totalSeats - offer.bookedSeats.length - offer.blockedSeats.length),
      0,
    );
    const previewVehicleCount = matchedSearchOffers.length;
    const featuredCities = ['Leh', 'Kargil', 'Srinagar', 'Jammu', 'Zanskar'];
    const hotDestinations = [
      {
        title: 'Pangong Lake',
        route: { from: 'Leh', to: 'Pangong' },
        image: '/places/pangong-lake.jpg',
        badge: 'HOT DESTINATION',
        accent: '#00BBF9',
        copy: 'Crystal-blue water and the most cinematic departure board in Ladakh.',
      },
      {
        title: 'Nubra Valley',
        route: { from: 'Leh', to: 'Nubra' },
        image: '/places/nubra-valley.jpg',
        badge: 'SUNRISE RUN',
        accent: '#FEE440',
        copy: 'Sand dunes, cold desert air, and early mountain departures.',
      },
      {
        title: 'Srinagar Valley',
        route: { from: 'Kargil', to: 'Srinagar' },
        image: '/places/srinagar-valley.jpg',
        badge: 'LONG HAUL',
        accent: '#F15BB5',
        copy: 'A premium corridor from Kargil into the valley with scenic descent views.',
      },
      {
        title: 'Zanskar Escape',
        route: { from: 'Leh', to: 'Zanskar' },
        image: '/places/zanskar.jpg',
        badge: 'REMOTE PICK',
        accent: '#9B5DE5',
        copy: 'Remote highland roads for travelers chasing the wildest side of Ladakh.',
      },
    ];

    const homeBackgroundClass = isLightMode ? 'bg-[#f5f1e8] text-[#141414]' : 'bg-surface text-on-surface';
    const homeHeaderClass = isLightMode
      ? 'border-black/10 bg-[#f7f3ec]/92'
      : 'border-white/6 bg-[#0e0e0e]/92';
    const homeHeadingClass = isLightMode ? 'text-[#111111]' : 'text-white';
    const homeSupportClass = isLightMode ? 'text-black/45' : 'text-white/42';
    const homeSectionHeadingClass = isLightMode ? 'text-[#111111]' : 'text-white';

    return (
      <div className={`flex min-h-screen flex-col items-center overflow-x-hidden ${homeBackgroundClass}`}>
        <header className={`fixed left-0 right-0 top-0 z-50 mx-auto flex h-16 w-full max-w-md items-center justify-between border-b px-4 py-2 backdrop-blur-md ${homeHeaderClass}`}>
          <div className="flex items-center gap-3">
            <AvatarBubble borderClass="border-primary" size="h-10 w-10" src={passengerAvatar} />
          </div>
          <BrandLockup className="max-w-[168px]" showCaption={false} size="xs" />
          <MonoToggleButton ariaLabel="Toggle background theme" checked={isLightMode} onClick={() => setIsLightMode((current) => !current)} />
        </header>

        <main className="relative flex w-full max-w-md flex-1 flex-col gap-8 overflow-hidden px-5 pb-36 pt-24">
          <div className="pointer-events-none absolute -left-16 top-16 h-48 w-48 rounded-full bg-[#9B5DE5]/20 blur-3xl" />
          <div className="pointer-events-none absolute -right-20 top-44 h-56 w-56 rounded-full bg-[#00BBF9]/14 blur-3xl" />
          <div className="pointer-events-none absolute bottom-32 left-10 h-44 w-44 rounded-full bg-[#F15BB5]/10 blur-3xl" />

          <section className="z-10 mt-1">
            <p className="font-label text-[10px] font-bold uppercase tracking-[0.26em] text-[#00BBF9]">Passenger Search</p>
            <h2 className={`mt-2 font-headline text-5xl font-black leading-[0.92] tracking-tight ${homeHeadingClass}`}>
              Where to <span className="text-[#00BBF9]">next?</span>
            </h2>
          </section>

          <section className="relative z-10">
            <div className="absolute inset-0 translate-x-2 translate-y-3 rounded-[2.2rem] bg-[#140d1d]" />
            <div className="home-search-shell relative rounded-[2.2rem] p-5">
              <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                  <p className="font-label text-[10px] font-bold uppercase tracking-[0.28em] text-[#00BBF9]">Route Builder</p>
                  <h3 className="mt-2 font-headline text-2xl font-bold text-white">Build your departure</h3>
                </div>
                <div className="rounded-full border border-white/10 bg-[#201a37] px-3 py-2">
                  <span className="font-label text-[10px] font-bold uppercase tracking-[0.18em] text-[#FEE440]">Exact seats</span>
                </div>
              </div>

              <div className="flex flex-col gap-5">
                <div className="group">
                  <label className="mb-2 block pl-1 font-label text-[10px] font-bold tracking-[0.24em] text-secondary">FROM</label>
                  <div className="home-pill-field flex items-center gap-3 rounded-[1.8rem] px-4 py-4 transition-transform group-focus-within:-translate-y-0.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0e2231] shadow-[0_6px_0_0_#081018]">
                      <span className="material-symbols-outlined text-[#00BBF9]">location_on</span>
                    </div>
                    <select
                      value={searchDraft.from}
                      onChange={(event) =>
                        setSearchDraft((current) => {
                          const from = event.target.value;
                          const to = current.to === from ? CITIES.find((city) => city !== from) || current.to : current.to;
                          return { ...current, from, to };
                        })
                      }
                      className="w-full bg-transparent font-headline text-2xl font-bold text-white outline-none"
                    >
                      {CITIES.map((city) => (
                        <option key={city} value={city} className="text-black">
                          {city}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="-my-1 flex justify-center">
                  <button
                    onClick={() => setSearchDraft((current) => ({ ...current, from: current.to, to: current.from }))}
                    className="flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-[#201a37] shadow-[0_8px_0_0_#110d19] transition-transform active:translate-y-1 active:shadow-[0_4px_0_0_#110d19]"
                  >
                    <span className="material-symbols-outlined text-[#FEE440]">swap_vert</span>
                  </button>
                </div>

                <div className="group">
                  <label className="mb-2 block pl-1 font-label text-[10px] font-bold tracking-[0.24em] text-secondary">TO</label>
                  <div className="home-pill-field flex items-center gap-3 rounded-[1.8rem] px-4 py-4 transition-transform group-focus-within:-translate-y-0.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#261a3c] shadow-[0_6px_0_0_#140d21]">
                      <span className="material-symbols-outlined text-[#9B5DE5]">flag</span>
                    </div>
                    <select
                      value={searchDraft.to}
                      onChange={(event) => setSearchDraft((current) => ({ ...current, to: event.target.value }))}
                      className="w-full bg-transparent font-headline text-2xl font-bold text-white outline-none"
                    >
                      {CITIES.filter((city) => city !== searchDraft.from).map((city) => (
                        <option key={city} value={city} className="text-black">
                          {city}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="group">
                  <label className="mb-2 block pl-1 font-label text-[10px] font-bold tracking-[0.24em] text-secondary">DATE</label>
                  <div className="home-pill-field flex items-center gap-3 rounded-[1.8rem] px-4 py-4 transition-transform group-focus-within:-translate-y-0.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#33172c] shadow-[0_6px_0_0_#190a14]">
                      <span className="material-symbols-outlined text-[#F15BB5]">calendar_month</span>
                    </div>
                    <input
                      type="date"
                      min={todayIso}
                      value={searchDraft.date}
                      onChange={(event) => setSearchDraft((current) => ({ ...current, date: event.target.value }))}
                      className="w-full bg-transparent font-headline text-2xl font-bold text-white outline-none [color-scheme:dark]"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3">
                <div className="rounded-[1.3rem] border border-white/8 bg-[#171325] p-3 text-center">
                  <p className="font-label text-[9px] uppercase tracking-[0.22em] text-white/50">Vehicles</p>
                  <p className="mt-2 font-headline text-lg font-bold text-[#FEE440]">{previewVehicleCount}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-white/40">available</p>
                </div>
                <div className="rounded-[1.3rem] border border-white/8 bg-[#171325] p-3 text-center">
                  <p className="font-label text-[9px] uppercase tracking-[0.22em] text-white/50">Date</p>
                  <p className="mt-2 font-headline text-lg font-bold text-[#00BBF9]">{formatFilterDate(searchDraft.date)}</p>
                </div>
                <div className="rounded-[1.3rem] border border-white/8 bg-[#171325] p-3 text-center">
                  <p className="font-label text-[9px] uppercase tracking-[0.22em] text-white/50">Seats</p>
                  <p className="mt-2 font-headline text-lg font-bold text-[#4ade80]">{availableSeatPreview}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-white/40">available</p>
                </div>
              </div>

              <button
                onClick={openSearchResults}
                className="mt-6 flex w-full items-center justify-center gap-3 rounded-full bg-[#F15BB5] py-5 shadow-[0_10px_0_0_#8f2f6b] transition-all active:translate-y-[3px] active:shadow-[0_5px_0_0_#8f2f6b]"
              >
                <span className="font-headline text-sm font-bold tracking-widest text-[#2a0920]">SEARCH RIDES</span>
                <span className="material-symbols-outlined text-[#2a0920]">arrow_forward</span>
              </button>
            </div>
          </section>

          <section className="z-10">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className={`font-headline text-lg font-bold ${homeSectionHeadingClass}`}>QUICK VIBES</h3>
                <p className={`mt-1 text-xs uppercase tracking-[0.18em] ${homeSupportClass}`}>Tap a city to start your route</p>
              </div>
              <span className="rounded-full border border-white/8 bg-[#171325] px-3 py-2 font-label text-[10px] font-bold uppercase tracking-[0.18em] text-[#FEE440]">
                City Picks
              </span>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {featuredCities.map((city) => {
                const active = searchDraft.from === city || searchDraft.to === city;
                return (
                  <button
                    key={city}
                    onClick={() =>
                      setSearchDraft((current) => ({
                        ...current,
                        to: city === current.from ? current.to : city,
                        from: city === current.to ? current.from : current.from,
                      }))
                    }
                    className={`rounded-full px-6 py-3 font-headline text-xs font-bold tracking-[0.18em] transition-all ${
                      active
                        ? 'bg-[#9B5DE5] text-white shadow-[0_8px_0_0_#6f3bc0]'
                        : 'border border-white/8 bg-[#171325] text-white/70 shadow-[0_8px_0_0_#0d0c14]'
                    }`}
                  >
                    {city.toUpperCase()}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="z-10 mt-1">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className={`font-headline text-lg font-bold ${homeSectionHeadingClass}`}>HOT DESTINATIONS</h3>
                <p className={`mt-1 text-xs uppercase tracking-[0.18em] ${homeSupportClass}`}>One tap route starters</p>
              </div>
              <span className={`font-label text-[10px] uppercase tracking-[0.24em] ${isLightMode ? 'text-black/40' : 'text-white/38'}`}>{hotDestinations.length} cards</span>
            </div>
            <div className="space-y-4">
              {hotDestinations.map((item) => {
                const suggestedDate = suggestedDateForRoute(item.route.from, item.route.to);
                return (
                  <button
                    key={item.title}
                    onClick={() => {
                      setSearchDraft({ from: item.route.from, to: item.route.to, date: suggestedDate });
                      setRouteFilter(`${item.route.from} → ${item.route.to}`);
                      setDateFilter(suggestedDate);
                      setView('market');
                    }}
                    className="home-spotlight-card group relative w-full overflow-hidden rounded-[2rem] bg-[#161616] text-left"
                  >
                    <div
                      className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
                      style={{ backgroundImage: `url('${item.image}')` }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-[#120a1d] via-[#120a1d]/54 to-black/18" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/78 via-black/24 to-transparent" />
                    <div className="relative flex min-h-[210px] flex-col justify-between p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div className="home-float-chip rounded-full px-4 py-2">
                          <span className="font-label text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: item.accent }}>{item.badge}</span>
                        </div>
                        <div className="rounded-full bg-[#F15BB5] px-3 py-2 shadow-[0_6px_0_0_#8f2f6b]">
                          <span className="material-symbols-outlined text-[#2a0920]">north_east</span>
                        </div>
                      </div>

                      <div>
                        <p className="font-label text-[10px] font-bold uppercase tracking-[0.24em]" style={{ color: item.accent }}>
                          {item.route.from} → {item.route.to}
                        </p>
                        <h4 className="mt-2 font-headline text-3xl font-black leading-none text-white">{item.title}</h4>
                        <p className="mt-2 max-w-[240px] text-sm text-white/72">{item.copy}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </main>

        <PassengerBottomNav active="home" />
      </div>
    );
  };

  const MarketView = () => (
    <div className="min-h-screen bg-surface text-on-surface">
      <header className="fixed top-0 z-50 flex h-20 w-full max-w-md items-center justify-between bg-[#0e0e0e] px-6 shadow-[0_4px_0_0_#1f2020]">
        <div className="flex items-center gap-3">
          <span className="material-symbols-outlined text-3xl text-[#9B5DE5]">rocket_launch</span>
          <BrandLockup className="max-w-[168px]" showCaption={false} size="xs" />
        </div>
        <button onClick={() => setView('alerts')} className="text-white transition-transform active:scale-95">
          <span className="material-symbols-outlined">notifications</span>
        </button>
      </header>

      <main className="mx-auto max-w-md px-4 pb-32 pt-24">
        <section className="mb-10 space-y-5">
          <div>
            <p className="mb-2 px-1 font-label text-[10px] font-bold uppercase tracking-[0.28em] text-[#00BBF9]">Route Filter</p>
            <div className="flex gap-4 overflow-x-auto py-2">
              {routeChips.map((chip) => (
                <button
                  key={chip}
                  onClick={() => setRouteFilter(chip)}
                  className={`whitespace-nowrap rounded-full px-6 py-3 font-headline text-sm font-bold tracking-tight transition-all ${
                    chip === routeFilter
                      ? 'bg-[#9B5DE5] text-white shadow-[0_6px_0_0_#6f3bc0]'
                      : 'border border-white/6 bg-surface-container-high text-on-surface-variant'
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 px-1 font-label text-[10px] font-bold uppercase tracking-[0.28em] text-[#00BBF9]">Date Filter</p>
            <div className="flex gap-4 overflow-x-auto py-2">
              {dateChips.map((chip) => (
                <button
                  key={chip}
                  onClick={() => setDateFilter(chip)}
                  className={`whitespace-nowrap rounded-full px-6 py-3 font-headline text-sm font-bold tracking-tight transition-all ${
                    chip === dateFilter
                      ? 'bg-[#F15BB5] text-[#2a0920] shadow-[0_6px_0_0_#8f2f6b]'
                      : 'border border-white/6 bg-surface-container-high text-on-surface-variant'
                  }`}
                >
                  {chip === 'All Dates' ? chip : formatFilterDate(chip)}
                </button>
              ))}
            </div>
          </div>
        </section>

        <div className="space-y-8">
          {filteredOffers.length === 0 && (
            <div className="rounded-[2rem] border border-dashed border-white/10 bg-surface-container-low p-8 text-center shadow-[0_8px_0_0_#131313]">
              <h3 className="font-headline text-2xl font-bold text-on-surface">No rides on this date yet</h3>
              <p className="mt-2 text-sm text-on-surface-variant">
                {routeFilter === 'All Routes' ? 'No marketplace rides are posted' : routeFilter}
                {dateFilter === 'All Dates' ? '' : ` on ${formatShortDate(dateFilter)}`}.
              </p>
              <button
                onClick={() => {
                  setRouteFilter('All Routes');
                  setDateFilter('All Dates');
                }}
                className="mt-5 rounded-full bg-[#9B5DE5] px-6 py-3 font-headline text-sm font-bold text-white shadow-[0_6px_0_0_#6f3bc0] active:translate-y-[2px] active:shadow-[0_3px_0_0_#6f3bc0]"
              >
                Show All Rides
              </button>
            </div>
          )}

          {filteredOffers.map((offer, index) => {
            const style = rideAccent(index);
            const available = offer.totalSeats - offer.bookedSeats.length - offer.blockedSeats.length;
            const driverRating = getDriverRating(offer.driverName, offer.rating);
            return (
              <div key={offer.id} className={`relative overflow-hidden rounded-[2rem] border border-white/6 bg-surface-container-high p-5 ${style.shadow}`}>
                <div className="flex flex-col gap-6">
                  <div className="flex items-start justify-between">
                    <div className="flex flex-col">
                      <span className={`font-headline text-3xl font-black leading-none ${style.accent}`}>{offer.time.replace(' AM', '').replace(' PM', '')}</span>
                      <span className="mt-1 font-label text-[10px] uppercase tracking-widest text-on-surface-variant">{offer.time.includes('AM') ? 'AM' : 'PM'} DEPARTURE</span>
                    </div>
                    <div className="flex flex-col items-end gap-2 text-right">
                      <span className="font-headline text-lg font-bold uppercase text-on-surface">
                        {offer.from} → {offer.to}
                      </span>
                      <span className="rounded-full border border-white/8 bg-surface-container-low px-3 py-1 font-label text-[10px] font-black uppercase tracking-[0.22em] text-[#00BBF9]">
                        {formatShortDate(offer.date)}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 font-label text-[10px] font-black uppercase tracking-tighter ${style.badge}`}>
                        {index === 0 ? 'High Pass Express' : index === 1 ? 'Khardung-La Route' : 'Shared Bus'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 rounded-lg bg-surface-container-low p-3">
                    <img className="h-12 w-12 rounded-full border-2 border-white/20 object-cover" src={DESTINATION_IMAGES[offer.to] || DESTINATION_IMAGES.default} alt={offer.driverName} />
                    <div className="flex flex-col">
                      <span className="font-headline text-md font-bold leading-tight">{offer.driverName}</span>
                      <span className="text-xs text-on-surface-variant">
                        {offer.vehicleType} • {offer.vehicleNo}
                      </span>
                    </div>
                    <div className="ml-auto flex items-center gap-1 rounded-md bg-surface-container-highest px-2 py-1">
                      <span className="material-symbols-outlined text-sm text-[#FEE440]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                      <span className="font-headline text-xs font-bold">{driverRating.average.toFixed(1)}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex -space-x-2">
                        {Array.from({ length: offer.totalSeats }).map((_, seatIndex) => {
                          const seatNumber = seatIndex + 1;
                          const filled = offer.bookedSeats.includes(seatNumber) || offer.blockedSeats.includes(seatNumber);
                          return <div key={seatNumber} className={`h-3 w-3 rounded-full ${filled ? style.dots : 'border border-outline-variant bg-surface-container-highest'}`} />;
                        })}
                      </div>
                      <span className={`ml-2 font-label text-xs font-black uppercase tracking-widest ${style.availability}`}>{available}/{offer.totalSeats} SEATS</span>
                    </div>
                    <button
                      onClick={() => openRide(offer)}
                      className="rounded-full bg-[#F15BB5] px-8 py-3 font-headline text-sm font-black uppercase tracking-tighter text-[#2a0920] shadow-[0_6px_0_0_#8f2f6b] transition-all active:translate-y-[2px] active:shadow-[0_3px_0_0_#8f2f6b]"
                    >
                      BOOK
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </main>

      <PassengerBottomNav active="market" />
    </div>
  );

  const SeatsView = () => {
    const useCrystaMatrix = selectedVehicle.seats === 7 && selectedVehicle.layout.join(',') === '1,3,3';

    const renderPassengerSeat = (seat: number, sizeClass = 'h-14 w-14') => {
      if (!selectedRide) {
        return null;
      }

      const unavailable = selectedRide.bookedSeats.includes(seat) || selectedRide.blockedSeats.includes(seat);
      const selected = selectedSeat === seat;
      const seatClass = selected
        ? 'bg-[#9B5DE5] text-white shadow-[0_4px_0_0_#6f3bc0]'
        : unavailable
          ? 'bg-[#F15BB5] text-on-primary shadow-[0_4px_0_0_#9d3a75]'
          : 'bg-[#00F5D4] text-on-primary-fixed shadow-[0_4px_0_0_#009d89]';

      return (
        <button key={seat} onClick={() => !unavailable && setSelectedSeat(seat)} className="flex flex-col items-center gap-2 active:scale-90">
          <div className={`flex ${sizeClass} items-center justify-center rounded-xl ${seatClass}`}>
            <span className={`font-headline ${sizeClass === 'h-14 w-12' ? 'text-md' : 'text-lg'} font-bold`}>{getSeatLabel(seat, selectedVehicle.layout)}</span>
          </div>
        </button>
      );
    };

    return (
      <div className="min-h-screen bg-background text-on-surface font-body">
        <header className="fixed top-0 z-50 flex h-16 w-full max-w-md items-center justify-between bg-[#131313] px-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setView('market')} className="active:scale-95">
              <span className="material-symbols-outlined text-[#9B5DE5]">arrow_back</span>
            </button>
            <BrandLockup className="max-w-[168px]" showCaption={false} size="xs" />
          </div>
          <div className="flex items-center gap-4">
            <button onClick={() => setView('alerts')} className="text-gray-400">
              <span className="material-symbols-outlined">notifications</span>
            </button>
            <AvatarBubble borderClass="border-primary" size="h-8 w-8" src={passengerAvatar} />
          </div>
        </header>

        <main className="mx-auto max-w-md px-6 pb-32 pt-20">
          {selectedRide && (
            <>
              <section className="mb-8">
                <div className="rounded-xl border-l-4 border-primary bg-surface-container-low p-6 shadow-[4px_4px_0_0_#1f2020]">
                  <div className="mb-4 flex items-start justify-between">
                    <div>
                      <span className="mb-1 block font-label text-[10px] uppercase tracking-widest text-primary">ROUTE DETAILS</span>
                      <h2 className="font-headline text-xl font-bold leading-tight">
                        {selectedRide.from.toUpperCase()} TO {selectedRide.to.toUpperCase()}
                      </h2>
                      <p className="text-sm font-medium text-on-surface-variant">
                        {selectedRide.vehicleType} • {selectedRide.totalSeats}-Seater Premium
                      </p>
                    </div>
                    <div className="flex items-center gap-1 rounded-full bg-surface-container-high px-3 py-1">
                      <span className="material-symbols-outlined text-lg text-secondary">schedule</span>
                      <span className="font-headline text-sm font-bold">{selectedRide.time}</span>
                    </div>
                  </div>
                  <div className="mt-6 flex items-center gap-4">
                    <img className="h-10 w-10 rounded-full border-4 border-surface-container-low object-cover" src={DESTINATION_IMAGES[selectedRide.to] || DESTINATION_IMAGES.default} alt={selectedRide.driverName} />
                    <div>
                      <p className="font-label text-xs uppercase text-on-surface-variant">Driver</p>
                      <p className="text-sm font-bold">
                        {selectedRide.driverName} <span className="text-secondary">★ {getDriverRating(selectedRide.driverName, selectedRide.rating).average.toFixed(1)}</span>
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              <section className="mb-8 flex items-center justify-between rounded-full bg-surface-container-high px-6 py-4">
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-[#00F5D4]" />
                  <span className="font-label text-[10px] font-bold text-on-surface-variant">FREE</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-[#F15BB5]" />
                  <span className="font-label text-[10px] font-bold text-on-surface-variant">BOOKED</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-[#9B5DE5]" />
                  <span className="font-label text-[10px] font-bold text-on-surface-variant">SELECTED</span>
                </div>
              </section>

              <section className="relative">
                {useCrystaMatrix ? (
                  <div className="relative mx-auto max-w-[320px] rounded-[4rem] border-4 border-surface-container-high bg-surface-container-low p-6 shadow-[0_10px_0_0_#1f2020]">
                    <div className="mb-8 h-8 w-full rounded-t-[3rem] bg-surface-container-high opacity-40" />

                    <div className="space-y-5">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="rounded-[1.5rem] border border-outline-variant/20 bg-surface-container-highest p-4">
                          <div className="mb-3 text-center font-label text-[10px] font-bold uppercase tracking-[0.2em] text-outline">DRIVER</div>
                          <div className="flex items-center justify-center">
                            <div className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-outline-variant bg-surface-container-high">
                              <span className="material-symbols-outlined text-3xl text-outline">airline_seat_recline_normal</span>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-[1.5rem] border border-outline-variant/20 bg-surface-container-highest p-4">
                          <div className="mb-3 text-center font-label text-[10px] font-bold uppercase tracking-[0.2em] text-on-surface-variant">FRONT CABIN</div>
                          <div className="flex justify-center">{renderPassengerSeat(1)}</div>
                        </div>
                      </div>

                      <div className="rounded-[1.5rem] border border-outline-variant/20 bg-surface-container-highest p-4">
                        <div className="mb-4 text-center font-label text-[10px] font-bold uppercase tracking-[0.2em] text-on-surface-variant">MIDDLE ROW</div>
                        <div className="grid grid-cols-3 justify-items-center gap-3">
                          {[2, 3, 4].map((seat) => renderPassengerSeat(seat))}
                        </div>
                      </div>

                      <div className="rounded-[1.5rem] border border-outline-variant/20 bg-surface-container-highest p-4">
                        <div className="mb-4 text-center font-label text-[10px] font-bold uppercase tracking-[0.2em] text-on-surface-variant">LAST ROW</div>
                        <div className="grid grid-cols-3 justify-items-center gap-3">
                          {[5, 6, 7].map((seat) => renderPassengerSeat(seat))}
                        </div>
                      </div>
                    </div>

                    <div className="mt-8 h-12 w-full rounded-b-[2rem] bg-surface-container-high opacity-20" />
                  </div>
                ) : (
                  <div className="relative mx-auto max-w-[280px] rounded-[4rem] border-4 border-surface-container-high bg-surface-container-low p-8">
                    <div className="mb-8 h-8 w-full rounded-t-[3rem] bg-surface-container-high opacity-40" />
                    <div className="grid grid-cols-2 justify-items-center gap-x-12 gap-y-12">
                      <div className="flex flex-col items-center gap-2">
                        <div className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-outline-variant bg-surface-container-highest">
                          <span className="material-symbols-outlined text-3xl text-outline">airline_seat_recline_normal</span>
                        </div>
                        <span className="font-label text-[10px] font-bold uppercase text-outline">DRIVER</span>
                      </div>

                      {seatRows[0]?.map((seat) => (
                        <div key={`front-${seat}`} className="flex flex-col items-center gap-2">
                          {renderPassengerSeat(seat)}
                          <span className="font-label text-[10px] font-bold uppercase text-on-surface-variant">FRONT</span>
                        </div>
                      ))}

                      {seatRows.slice(1, 2).map((row) => row.map((seat) => renderPassengerSeat(seat)))}

                      <div className="col-span-2 grid w-full grid-cols-3 gap-4">
                        {seatRows.slice(2).flat().map((seat) => renderPassengerSeat(seat, 'h-14 w-12'))}
                      </div>
                    </div>
                    <div className="mt-12 h-12 w-full rounded-b-[2rem] bg-surface-container-high opacity-20" />
                  </div>
                )}
              </section>
            </>
          )}
        </main>

        {selectedRide && selectedSeat !== null && (
          <div className="fixed bottom-24 left-1/2 z-40 flex w-[calc(100%-3rem)] max-w-md -translate-x-1/2 items-center justify-between rounded-[1.6rem] bg-[#F15BB5] px-6 py-4 text-[#2a0920] shadow-[0_8px_0_0_#8f2f6b]">
            <div>
              <p className="font-label text-[10px] font-bold uppercase opacity-80">SELECTED</p>
              <p className="font-headline text-lg font-bold tracking-tight">{describeSeat(getSeatLabel(selectedSeat, selectedVehicle.layout))}</p>
            </div>
            <button onClick={confirmSeat} className="rounded-full bg-[#0e0e0e] px-6 py-2 font-headline text-sm font-bold text-white shadow-[0_4px_0_0_#2d0d22]">
              CONFIRM
            </button>
          </div>
        )}

        <PassengerBottomNav active="bookings" />
      </div>
    );
  };

  const TicketView = () => {
    if (!activeTicket) return <BookingsView />;

    const ticketVehicle = VEHICLES.find((vehicle) => vehicle.type === activeTicket.vehicleType) || VEHICLES[0];
    const seatLabel = getSeatLabel(activeTicket.seats[0], ticketVehicle.layout);
    const activeDriverRating = getDriverRating(activeTicket.driverName, activeTicketOffer?.rating || 4.9);

    return (
      <div className="min-h-screen bg-background pb-32 font-body text-on-surface">
        <header className="fixed top-0 z-50 flex h-16 w-full max-w-md items-center justify-between bg-[#0e0e0e] px-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setView('bookings')} className="text-secondary">
              <span className="material-symbols-outlined">arrow_back</span>
            </button>
            <BrandLockup className="max-w-[168px]" showCaption={false} size="xs" />
          </div>
          <button
            onClick={() => void shareTripTicket(activeTicket)}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-container-highest transition-transform active:scale-95"
          >
            <span className="material-symbols-outlined text-on-surface-variant">share</span>
          </button>
        </header>

        <main className="mx-auto max-w-md px-6 pt-24">
          <div className="mb-10 text-center">
            <div className="mb-6 inline-flex h-20 w-20 items-center justify-center rounded-full bg-secondary shadow-[6px_6px_0_0_#00394e]">
              <span className="material-symbols-outlined text-4xl text-on-secondary-fixed" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
            </div>
            <h2 className="mb-2 font-headline text-4xl font-bold uppercase tracking-tight">Ride Secured</h2>
            <p className="font-label text-sm tracking-widest text-on-surface-variant">ORDER #{activeTicket.id}</p>
          </div>

          <div className="relative mb-12">
            <div className="absolute inset-0 translate-x-3 translate-y-3 rounded-[2rem] bg-primary opacity-20" />
            <div className="relative overflow-hidden rounded-[2rem] border border-white/6 bg-surface-container-high shadow-[0_10px_0_0_#6f3bc0]">
              <div className="relative bg-surface-container-highest p-8">
                <div className="mb-8 flex items-center justify-between">
                  <div
                    className={`rounded-full px-4 py-1 font-label text-[10px] font-black uppercase tracking-widest ${
                      activeTicket.status === 'COMPLETED'
                        ? 'bg-secondary text-on-secondary-fixed'
                        : activeTicket.status === 'CANCELLED'
                          ? 'bg-[#ef4444] text-white'
                          : 'bg-tertiary text-on-tertiary'
                    }`}
                  >
                    {activeTicket.status === 'BOOKED' ? 'Confirmed' : activeTicket.status.replace('_', ' ')}
                  </div>
                  <span className="font-headline font-bold text-secondary">{describeSeat(seatLabel)}</span>
                </div>
                <div className="mb-2 flex items-center justify-between gap-4">
                  <div className="flex flex-col">
                    <span className="mb-1 font-label text-xs uppercase tracking-widest text-on-surface-variant">From</span>
                    <span className="font-headline text-3xl font-bold leading-none">{activeTicket.from.toUpperCase()}</span>
                    <span className="text-sm text-on-surface-variant">Main Square</span>
                  </div>
                  <div className="flex flex-1 flex-col items-center px-4">
                    <div className="relative flex h-[2px] w-full items-center justify-center bg-outline-variant">
                      <span className="material-symbols-outlined absolute bg-surface-container-highest px-2 text-secondary">directions_car</span>
                    </div>
                    <span className="mt-4 font-label text-[10px] font-bold text-on-surface-variant">5.5 HOURS</span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="mb-1 font-label text-xs uppercase tracking-widest text-on-surface-variant">To</span>
                    <span className="font-headline text-3xl font-bold leading-none">{activeTicket.to.toUpperCase()}</span>
                    <span className="text-sm text-on-surface-variant">Hunder Camp</span>
                  </div>
                </div>
              </div>

              <div className="relative flex h-10 items-center">
                <div className="absolute -translate-x-4 left-0 h-8 w-8 rounded-full bg-background" />
                <div className="absolute right-0 translate-x-4 h-8 w-8 rounded-full bg-background" />
                <div className="mx-6 w-full border-t-2 border-dashed border-outline-variant" />
              </div>

              <div className="p-8 pt-2">
                <div className="mb-10 grid grid-cols-2 gap-y-8">
                  <div>
                    <span className="mb-1 block font-label text-xs uppercase tracking-widest text-on-surface-variant">Date</span>
                    <span className="font-headline text-lg font-bold">{formatShortDate(activeTicket.date)}</span>
                  </div>
                  <div className="text-right">
                    <span className="mb-1 block font-label text-xs uppercase tracking-widest text-on-surface-variant">Departure</span>
                    <span className="font-headline text-lg font-bold">{activeTicketOffer?.time || '06:30 AM'}</span>
                  </div>
                  <div>
                    <span className="mb-1 block font-label text-xs uppercase tracking-widest text-on-surface-variant">Seat Assignment</span>
                    <span className="font-headline text-lg font-bold text-primary">{describeSeat(seatLabel)}</span>
                  </div>
                  <div className="text-right">
                    <span className="mb-1 block font-label text-xs uppercase tracking-widest text-on-surface-variant">Vehicle</span>
                    <span className="font-headline text-lg font-bold">{activeTicket.vehicleType}</span>
                  </div>
                </div>

                <div className="mb-8 flex items-center gap-4 rounded-[1.4rem] bg-surface-container-low p-4">
                  <img className="h-14 w-14 rounded-full border-2 border-secondary object-cover" src={DESTINATION_IMAGES[activeTicket.to] || DESTINATION_IMAGES.default} alt={activeTicket.driverName} />
                  <div>
                    <span className="block font-label text-[10px] uppercase tracking-widest text-on-surface-variant">Your Driver</span>
                    <span className="font-headline text-md font-bold">{activeTicket.driverName}</span>
                    <div className="flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs text-[#FEE440]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                      <span className="text-xs font-bold text-on-surface-variant">
                        {activeDriverRating.average.toFixed(1)} {activeDriverRating.count > 0 ? `(${activeDriverRating.count} review${activeDriverRating.count === 1 ? '' : 's'})` : '(new driver)'}
                      </span>
                    </div>
                  </div>
                  <div className="ml-auto rounded-full bg-secondary-container p-2">
                    <span className="material-symbols-outlined text-on-secondary-container">call</span>
                  </div>
                </div>

                {activeTicket.status === 'COMPLETED' && <FeedbackStars trip={activeTicket} compact />}

                <div className="flex flex-col items-center gap-4 py-4">
                  <div className="rounded-lg bg-white p-3">
                    <div className="flex h-32 w-32 items-center justify-center bg-[#111] text-[11px] font-bold text-white">TICKET QR</div>
                  </div>
                  <span className="font-label text-xs font-bold text-on-surface-variant">PRESENT AT BOARDING</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mb-12 rounded-[1.8rem] border border-[#f15bb5]/20 bg-surface-container-low p-6 shadow-[0_8px_0_0_#2d1020]">
            <h3 className="mb-3 flex items-center gap-2 font-headline font-bold uppercase tracking-tight">
              <span className="material-symbols-outlined text-tertiary">info</span>
              Important Info
            </h3>
            <ul className="space-y-3 text-sm text-on-surface-variant">
              <li className="flex items-start gap-2"><span className="font-bold text-on-surface">•</span>Please arrive at the pickup point 15 mins early.</li>
              <li className="flex items-start gap-2"><span className="font-bold text-on-surface">•</span>Altitude sickness meds are recommended for this route.</li>
            </ul>
          </div>

          <div className="flex flex-col gap-4">
            {canCancelPassengerTrip(activeTicket) && (
              <button
                onClick={() => handleCancelBooking(activeTicket)}
                className="rounded-full bg-[#ef4444] py-5 font-headline text-lg font-extrabold uppercase tracking-wider text-white shadow-[0_8px_0_0_#991b1b]"
              >
                CANCEL BOOKING
              </button>
            )}
            <button onClick={downloadTicket} className="rounded-full bg-[#F15BB5] py-5 font-headline text-lg font-extrabold uppercase tracking-wider text-[#2a0920] shadow-[0_8px_0_0_#8f2f6b]">
              DOWNLOAD TICKET
            </button>
            <button onClick={() => setView('home')} className="rounded-full border border-white/6 bg-surface-container-high py-5 font-headline text-md font-bold uppercase tracking-widest text-on-surface">
              BACK TO HOME
            </button>
          </div>
        </main>
      </div>
    );
  };
  const BookingsView = () => (
    <div className="min-h-screen overflow-x-hidden bg-background pb-32 text-on-surface">
      <header className="fixed top-0 z-50 flex h-16 w-full max-w-md items-center justify-between bg-[#0e0e0e] px-6">
        <div className="flex items-center gap-3">
          <AvatarBubble borderClass="border-transparent" size="h-10 w-10" src={passengerAvatar} />
          <BrandLockup className="max-w-[168px]" showCaption={false} size="xs" />
        </div>
        <button onClick={() => setView('alerts')} className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-container-high active:scale-95">
          <span className="material-symbols-outlined text-[#9B5DE5]">notifications</span>
        </button>
      </header>

      <main className="mx-auto max-w-md px-6 pb-32 pt-24">
        <section className="mb-10">
          <h2 className="mb-2 font-headline text-4xl font-bold tracking-tight text-on-surface">My Bookings</h2>
          <p className="font-body text-on-surface-variant">Your upcoming and past adventures across the high passes.</p>
        </section>

        {bookingTab === 'past' && unratedCompletedTrips.length > 0 && (
          <section className="mb-8 rounded-[1.8rem] border border-[#FEE440]/20 bg-surface-container-low p-5 shadow-[0_8px_0_0_#262108]">
            <p className="font-label text-[10px] font-bold uppercase tracking-widest text-[#FEE440]">Feedback Pending</p>
            <h3 className="mt-2 font-headline text-2xl font-bold text-on-surface">Rate your completed ride</h3>
            <p className="mt-1 text-sm text-on-surface-variant">
              {unratedCompletedTrips.length} completed trip{unratedCompletedTrips.length === 1 ? '' : 's'} waiting for passenger feedback.
            </p>
          </section>
        )}

        <div className="mb-10 flex gap-4 overflow-x-auto pb-2">
          <button
            onClick={() => setBookingTab('upcoming')}
            className={`rounded-full px-8 py-3 font-label text-sm font-bold tracking-widest ${bookingTab === 'upcoming' ? 'bg-[#9B5DE5] text-white shadow-[0_6px_0_0_#6f3bc0]' : 'border border-white/6 bg-surface-container-high text-on-surface-variant'}`}
          >
            UPCOMING
          </button>
          <button
            onClick={() => setBookingTab('past')}
            className={`rounded-full px-8 py-3 font-label text-sm font-bold tracking-widest ${bookingTab === 'past' ? 'bg-[#9B5DE5] text-white shadow-[0_6px_0_0_#6f3bc0]' : 'border border-white/6 bg-surface-container-high text-on-surface-variant'}`}
          >
            PAST TRIPS
          </button>
        </div>

        <div className="space-y-8">
          {visibleTrips.map((trip, index) => {
            const ticketVehicle = VEHICLES.find((vehicle) => vehicle.type === trip.vehicleType) || VEHICLES[0];
            const seatLabel = getSeatLabel(trip.seats[0], ticketVehicle.layout);
            const featured = index === 0 && bookingTab === 'upcoming';
            return (
              <div key={trip.id} className="relative">
                {featured && <div className="absolute inset-0 translate-x-2 translate-y-2 rounded-[2rem] bg-[#9B5DE5] opacity-30" />}
                <div className={`relative rounded-[2rem] border border-white/6 ${featured ? 'bg-surface-container-high p-6 shadow-[0_10px_0_0_#6f3bc0]' : 'bg-surface-container-high p-6 shadow-[0_6px_0_0_#131313]'}`}>
                  <div className="mb-6 flex items-start justify-between">
                    <div>
                      <span className={`mb-3 inline-block rounded-full px-3 py-1 font-label text-[10px] font-bold tracking-widest ${trip.status === 'BOOKED' ? 'bg-primary text-on-primary' : 'bg-tertiary-container text-on-tertiary-container'}`}>
                        {trip.status === 'BOOKED' ? 'CONFIRMED' : trip.status.replace('_', ' ')}
                      </span>
                      <h3 className="font-headline text-2xl font-bold leading-tight text-on-surface">
                        {trip.from} <span className={featured ? 'text-secondary' : 'text-tertiary'}>→</span> {trip.to}
                      </h3>
                    </div>
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container-highest">
                      <span className={`material-symbols-outlined ${featured ? 'text-secondary' : 'text-tertiary'}`}>{featured ? 'explore' : 'near_me'}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 border-t border-outline-variant/10 pt-6">
                    <div>
                      <p className="mb-1 text-[10px] font-label font-bold tracking-widest text-on-surface-variant">DATE</p>
                      <p className="font-body font-bold text-on-surface">{formatShortDate(trip.date)}</p>
                    </div>
                    <div>
                      <p className="mb-1 text-[10px] font-label font-bold tracking-widest text-on-surface-variant">SEAT</p>
                      <p className="font-body font-bold text-on-surface">{describeSeat(seatLabel)}</p>
                    </div>
                  </div>

                  {trip.status === 'COMPLETED' && (
                    <div className="mt-6">
                      <FeedbackStars trip={trip} />
                    </div>
                  )}

                  <div className="mt-6 flex flex-wrap gap-3">
                    <button
                      onClick={() => {
                        setTicketTripId(trip.id);
                        setView('ticket');
                      }}
                      className="flex-1 rounded-full bg-[#F15BB5] px-4 py-3 font-label text-xs font-bold uppercase tracking-widest text-[#2a0920] shadow-[0_6px_0_0_#8f2f6b]"
                    >
                      View Ticket
                    </button>
                    {canCancelPassengerTrip(trip) && (
                      <button
                        onClick={() => handleCancelBooking(trip)}
                        className="rounded-full bg-[#ef4444] px-4 py-3 font-label text-xs font-bold uppercase tracking-widest text-white shadow-[0_6px_0_0_#991b1b]"
                      >
                        Cancel Booking
                      </button>
                    )}
                    {featured && (
                      <button
                        onClick={() => void shareTripTicket(trip)}
                        className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container-highest text-on-surface transition-transform active:scale-95"
                      >
                        <span className="material-symbols-outlined">share</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {visibleTrips.length === 0 && (
            <div className="rounded-[2rem] border border-dashed border-outline-variant/20 bg-surface-container-low p-10 text-center">
              <h3 className="font-headline text-2xl font-bold text-on-surface">No bookings yet</h3>
              <p className="mt-2 text-sm text-on-surface-variant">Secure a seat from the marketplace and your ticket will appear here.</p>
            </div>
          )}
        </div>
      </main>

      <PassengerBottomNav active="bookings" />
    </div>
  );

  const ProfileView = () => (
    <div className="min-h-screen overflow-x-hidden bg-background pb-32 font-body text-on-surface">
      <header className="fixed top-0 z-50 flex h-16 w-full max-w-md items-center justify-between bg-[#0e0e0e] px-6">
        <BrandLockup className="max-w-[168px]" showCaption={false} size="xs" />
        <div className="flex items-center gap-4">
          <button onClick={() => setView('alerts')} className="material-symbols-outlined rounded-full p-2 text-[#9B5DE5]">notifications</button>
          <AvatarBubble borderClass="border-transparent" size="h-8 w-8" src={passengerAvatar} />
        </div>
      </header>

      <main className="mx-auto max-w-md px-6 pt-24">
        <section className="mb-12 flex flex-col items-center">
          <div className="relative">
            <div className="w-32 h-32 rounded-full p-1 bg-surface-container-high shadow-[0_0_20px_rgba(155,93,229,0.3)]">
              {passengerAvatar ? (
                <img alt={user?.name || 'Passenger'} className="h-full w-full rounded-full object-cover" src={passengerAvatar} />
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-full bg-surface-container-highest">
                  <span className="material-symbols-outlined text-5xl text-on-surface-variant">person</span>
                </div>
              )}
            </div>
            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-secondary px-4 py-1 shadow-[4px_4px_0_0_#003549]">
              <span className="font-label text-xs font-bold uppercase tracking-widest text-on-secondary">VOYAGER</span>
            </div>
          </div>
          <div className="mt-8 text-center">
            <h2 className="mb-1 font-headline text-3xl font-bold tracking-tight text-on-surface">{user?.name}</h2>
            <p className="text-sm font-medium text-on-surface-variant">Member since July 2023</p>
          </div>
          <div className="mt-8 w-full">
            <button onClick={() => setView('editProfile')} className="flex w-full translate-y-[-4px] items-center justify-center gap-2 rounded-full bg-primary py-4 font-headline font-bold text-on-primary shadow-[0_4px_0_0_#340064] transition-all active:translate-y-0 active:shadow-none">
              <span className="material-symbols-outlined">edit</span>
              Edit Profile
            </button>
          </div>
        </section>

        <section className="mb-12">
          <div className="mb-6 flex items-center justify-between">
            <h3 className="font-headline text-lg font-bold uppercase tracking-wider text-secondary">Travel DNA</h3>
            <span className="rounded-full bg-surface-container-highest px-3 py-1 font-label text-[10px] text-on-surface-variant">PERSONALIZED</span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-surface-container-low p-5">
              <span className="material-symbols-outlined mb-3 text-3xl text-primary">ac_unit</span>
              <p className="text-[10px] font-label font-bold uppercase tracking-widest text-on-surface-variant">Climate</p>
              <p className="font-headline font-bold text-on-surface">Alpine Chill</p>
            </div>
            <div className="rounded-xl bg-surface-container-low p-5">
              <span className="material-symbols-outlined mb-3 text-3xl text-secondary">motorcycle</span>
              <p className="text-[10px] font-label font-bold uppercase tracking-widest text-on-surface-variant">Transport</p>
              <p className="font-headline font-bold text-on-surface">Enfield 500</p>
            </div>
            <div className="col-span-2 flex items-center justify-between rounded-xl bg-surface-container-low p-5">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-tertiary-container/20">
                  <span className="material-symbols-outlined text-2xl text-tertiary">hiking</span>
                </div>
                <div>
                  <p className="text-[10px] font-label font-bold uppercase tracking-widest text-on-surface-variant">Difficulty</p>
                  <p className="font-headline font-bold text-on-surface">Extreme Altitude</p>
                </div>
              </div>
              <span className="material-symbols-outlined text-outline">chevron_right</span>
            </div>
          </div>
        </section>

        <section className="mb-16 space-y-4">
          <h3 className="px-2 font-headline text-lg font-bold uppercase tracking-wider text-secondary">Account Config</h3>
          <div className="overflow-hidden rounded-[2rem] bg-surface-container-low">
            <div className="flex items-center justify-between p-5">
              <div className="flex items-center gap-4">
                <span className="material-symbols-outlined text-on-surface-variant">person_check</span>
                <span className="font-medium">Identity Verification</span>
              </div>
              <span className="text-xs font-bold uppercase text-secondary">Verified</span>
            </div>
            <div className="flex items-center justify-between p-5">
              <div className="flex items-center gap-4">
                <span className="material-symbols-outlined text-on-surface-variant">emergency_share</span>
                <span className="font-medium">SOS Contacts</span>
              </div>
              <span className="material-symbols-outlined text-outline-variant">chevron_right</span>
            </div>
            <div className="flex items-center justify-between p-5">
              <div className="flex items-center gap-4">
                <span className="material-symbols-outlined text-on-surface-variant">notifications_active</span>
                <span className="font-medium">Push Alerts</span>
              </div>
              <div className="relative h-5 w-10 rounded-full bg-secondary">
                <div className="absolute right-1 top-1 h-3 w-3 rounded-full bg-on-secondary" />
              </div>
            </div>
            <div className="flex items-center justify-between p-5">
              <div className="flex items-center gap-4">
                <span className="material-symbols-outlined text-on-surface-variant">security</span>
                <span className="font-medium">Privacy &amp; Data</span>
              </div>
              <span className="material-symbols-outlined text-outline-variant">chevron_right</span>
            </div>
          </div>
        </section>

        <button
          onClick={logout}
          className="mb-8 flex w-full translate-y-[-4px] items-center justify-center gap-2 rounded-full bg-surface-container-highest py-4 font-headline font-bold text-error shadow-[0_4px_0_0_#490013] transition-all active:translate-y-0 active:shadow-none"
        >
          <span className="material-symbols-outlined">logout</span>
          LOGOUT
        </button>
      </main>

      <PassengerBottomNav active="profile" />
    </div>
  );

  const EditProfileView = () => (
    <div className="min-h-screen overflow-x-hidden bg-background pb-32 font-body text-on-surface">
      <header className="fixed top-0 z-50 flex h-16 w-full max-w-md items-center justify-between bg-[#0e0e0e] px-6">
        <div className="flex items-center gap-3">
          <button onClick={() => setView('profile')} className="rounded-full p-2 text-[#9B5DE5] transition-transform active:scale-95" aria-label="Back to profile">
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <h1 className="font-headline text-2xl font-black uppercase tracking-tighter text-[#9B5DE5]">EDIT PROFILE</h1>
        </div>
        <AvatarBubble borderClass="border-primary" size="h-8 w-8" src={editAvatar || passengerAvatar} />
      </header>

      <main className="mx-auto max-w-md px-6 pb-32 pt-24">
        <section className="mb-8 rounded-[2rem] bg-surface-container-low p-6 shadow-[0_8px_0_0_#131313]">
          <div className="mb-6 flex flex-col items-center text-center">
            <div className="mb-4 h-32 w-32 overflow-hidden rounded-full border-4 border-[#9B5DE5] bg-surface-container-high shadow-[0_0_24px_rgba(155,93,229,0.38)]">
              {editAvatar || passengerAvatar ? (
                <img alt={editName || user?.name || 'Passenger'} className="h-full w-full object-cover" src={editAvatar || passengerAvatar} />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <span className="material-symbols-outlined text-5xl text-on-surface-variant">person</span>
                </div>
              )}
            </div>

            <label className="cursor-pointer rounded-full bg-[#00BBF9] px-5 py-3 font-headline text-sm font-bold uppercase tracking-widest text-[#03202c] shadow-[0_6px_0_0_#00394e] transition-all active:translate-y-[2px] active:shadow-[0_3px_0_0_#00394e]">
              Upload My Pic
              <input aria-label="Upload passenger photo" className="hidden" type="file" accept="image/*" onChange={loadPassengerAvatar} />
            </label>
            <p className="mt-3 text-xs uppercase tracking-[0.2em] text-on-surface-variant">Use a clear face photo for your marketplace profile.</p>
          </div>

          <div className="space-y-5">
            <div>
              <label className="mb-2 block font-label text-[10px] font-bold uppercase tracking-[0.28em] text-[#00BBF9]">Full Name</label>
              <input
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                placeholder="Enter your full name"
                className="w-full rounded-full border border-white/6 bg-surface-container-high px-5 py-4 text-base text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-[#9B5DE5]"
              />
            </div>

            <div>
              <label className="mb-2 block font-label text-[10px] font-bold uppercase tracking-[0.28em] text-[#00BBF9]">Mobile Number</label>
              <input
                value={editMobile}
                onChange={(event) => setEditMobile(event.target.value)}
                placeholder="Enter your mobile number"
                inputMode="numeric"
                className="w-full rounded-full border border-white/6 bg-surface-container-high px-5 py-4 text-base text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-[#9B5DE5]"
              />
            </div>
          </div>
        </section>

        <div className="space-y-4">
          <button
            onClick={savePassengerProfile}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#F15BB5] py-4 font-headline text-lg font-bold uppercase tracking-widest text-[#2a0920] shadow-[0_8px_0_0_#8f2f6b] transition-all active:translate-y-[2px] active:shadow-[0_4px_0_0_#8f2f6b]"
          >
            <span className="material-symbols-outlined">save</span>
            Save Details
          </button>
          <button
            onClick={() => setView('profile')}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-white/6 bg-surface-container-high py-4 font-headline text-sm font-bold uppercase tracking-widest text-on-surface transition-transform active:scale-95"
          >
            <span className="material-symbols-outlined">close</span>
            Cancel
          </button>
        </div>
      </main>

      <PassengerBottomNav active="profile" />
    </div>
  );

  const AlertsView = () => (
    <div className="flex min-h-screen flex-col bg-[#0e0e0e] text-white">
      <header className="fixed top-0 z-50 flex w-full max-w-md items-center justify-between bg-[#0e0e0e] px-6 py-4">
        <div className="flex items-center gap-4">
          <button onClick={() => setView('market')} className="material-symbols-outlined text-white">menu</button>
          <BrandLockup className="max-w-[168px]" showCaption={false} size="xs" />
        </div>
        <AvatarBubble borderClass="border-[#9B5DE5]" size="h-10 w-10" src={passengerAvatar} />
      </header>

      <div className="mt-[72px] h-[2px] bg-[#131313]" />
      <main className="mx-auto w-full max-w-md flex-1 px-4 pb-32 pt-8">
        <div className="mb-10">
          <h2 className="font-headline text-4xl font-bold tracking-tight text-on-surface">Alerts</h2>
          <p className="mt-2 text-lg text-on-surface-variant">Your mountain transit updates</p>
        </div>
        <div className="space-y-6">
          {notificationsForPassenger.map((item) => {
            const tone = notificationTone(item.tone);
            return (
              <div key={item.id} className="group relative transition-all duration-150 active:scale-[0.98]">
                <div className="absolute inset-0 translate-x-1 translate-y-1 rounded-xl" style={{ backgroundColor: tone.accent }} />
                <div className="relative flex items-start gap-4 rounded-xl bg-surface-container-high p-6">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full shadow-[4px_4px_0_0_#1f2020]" style={{ backgroundColor: tone.accent }}>
                    <span className="material-symbols-outlined font-bold text-[#0e0e0e]" style={{ fontVariationSettings: "'FILL' 1" }}>{tone.icon}</span>
                  </div>
                  <div className="flex-1">
                    <div className="mb-1 flex items-start justify-between">
                      <span className="font-label text-[10px] uppercase tracking-widest" style={{ color: tone.accent }}>{tone.title}</span>
                      <span className="font-label text-[10px] text-on-surface-variant">{Math.max(1, Math.round((Date.now() - item.timestamp) / 60000))} MIN AGO</span>
                    </div>
                    <h3 className="font-headline text-xl font-bold leading-tight text-on-surface">{item.title}</h3>
                    <p className="mt-1 text-sm text-on-surface-variant">{item.body}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-16 text-center">
          <button onClick={clearNotifications} className="rounded-full border border-white/5 bg-surface-container-highest px-8 py-4 font-label text-xs uppercase tracking-widest text-on-surface-variant">
            Clear All Notifications
          </button>
        </div>
      </main>
      <PassengerBottomNav active="market" />
    </div>
  );

  return (
    <>
      {view === 'home' && <HomeView />}
      {view === 'market' && <MarketView />}
      {view === 'seats' && <SeatsView />}
      {view === 'ticket' && <TicketView />}
      {view === 'bookings' && <BookingsView />}
      {view === 'profile' && <ProfileView />}
      {view === 'editProfile' && <EditProfileView />}
      {view === 'alerts' && <AlertsView />}
    </>
  );
};

