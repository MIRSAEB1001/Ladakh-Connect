import React, { useEffect, useMemo, useState } from 'react';
import { CITIES, DESTINATION_IMAGES, VEHICLES } from '../../constants';
import { useApp } from '../../context/AppContext';
import { AppNotification, RideOffer, Trip } from '../../types';
import { BrandLockup } from '../common/Brand';
import type { ChangeEvent } from 'react';

type OwnerView = 'home' | 'trips' | 'alerts' | 'profile' | 'editProfile';
type RideTab = 'upcoming' | 'past' | 'all';

type PublishDraft = {
  from: string;
  to: string;
  date: string;
  time: string;
};

const timeOptions = ['05:30 AM', '06:00 AM', '06:30 AM', '07:00 AM', '08:30 AM', '10:00 AM', '01:30 PM', '03:00 PM'];

const fileToDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Unable to read image.'));
    reader.readAsDataURL(file);
  });

const notificationStyles: Record<AppNotification['tone'], { shadow: string; chip: string; iconWrap: string; icon: string }> = {
  success: {
    shadow: 'bg-[#0ebdfc]',
    chip: 'text-[#0ebdfc]',
    iconWrap: 'bg-[#0ebdfc] shadow-[4px_4px_0_0_#00394e]',
    icon: 'check_circle',
  },
  warning: {
    shadow: 'bg-[#ff7ac6]',
    chip: 'text-[#ff7ac6]',
    iconWrap: 'bg-[#ff7ac6] shadow-[4px_4px_0_0_#4a1404]',
    icon: 'priority_high',
  },
  promo: {
    shadow: 'bg-[#F15BB5]',
    chip: 'text-[#ffd2ea] bg-[#321225] px-2 rounded-full',
    iconWrap: 'bg-[#F15BB5] shadow-[4px_4px_0_0_#8f2f6b]',
    icon: 'bolt',
  },
  primary: {
    shadow: 'bg-[#9B5DE5]',
    chip: 'text-[#9B5DE5]',
    iconWrap: 'bg-[#9B5DE5] shadow-[4px_4px_0_0_#56003b]',
    icon: 'dashboard',
  },
  info: {
    shadow: 'bg-[#9B5DE5]',
    chip: 'text-[#9B5DE5]',
    iconWrap: 'bg-[#9B5DE5] shadow-[4px_4px_0_0_#41007a]',
    icon: 'notifications',
  },
};

const routeMeta: Record<string, { distance: string; weather: string }> = {
  'Leh-Srinagar': { distance: '420 km', weather: 'Long-haul corridor' },
  'Srinagar-Leh': { distance: '420 km', weather: 'Long-haul corridor' },
  'Leh-Nubra': { distance: '160 km', weather: 'High altitude' },
  'Nubra-Leh': { distance: '160 km', weather: 'High altitude' },
  'Leh-Pangong': { distance: '225 km', weather: 'Lake approach' },
  'Pangong-Leh': { distance: '225 km', weather: 'Lake approach' },
  'Leh-Kargil': { distance: '220 km', weather: 'Mountain pass' },
  'Kargil-Leh': { distance: '220 km', weather: 'Mountain pass' },
  'Kargil-Srinagar': { distance: '205 km', weather: 'Valley link' },
  'Srinagar-Kargil': { distance: '205 km', weather: 'Valley link' },
  'Kargil-Jammu': { distance: '420 km', weather: 'Highway corridor' },
  'Jammu-Kargil': { distance: '420 km', weather: 'Highway corridor' },
  'Leh-Zanskar': { distance: '460 km', weather: 'Remote mountain road' },
  'Zanskar-Leh': { distance: '460 km', weather: 'Remote mountain road' },
  'Kargil-Zanskar': { distance: '240 km', weather: 'Valley mountain road' },
  'Zanskar-Kargil': { distance: '240 km', weather: 'Valley mountain road' },
  'Leh-Jammu': { distance: '700 km', weather: 'Interstate route' },
  'Jammu-Leh': { distance: '700 km', weather: 'Interstate route' },
};

const getRouteMeta = (from: string, to: string) => routeMeta[`${from}-${to}`] || { distance: 'Scenic route', weather: 'Mountain road' };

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

const getNextFuturePublishDraft = (from = 'Leh', to = 'Nubra'): PublishDraft => {
  const now = Date.now();
  const today = new Date(now).toISOString().split('T')[0];
  const nextTime = timeOptions.find((option) => parseDeparture(today, option).getTime() > now);

  if (nextTime) {
    return { from, to, date: today, time: nextTime };
  }

  const tomorrow = new Date(now + 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  return { from, to, date: tomorrow, time: timeOptions[0] };
};

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

const isOfferPast = (offer: RideOffer) => parseDeparture(offer.date, offer.time).getTime() < Date.now();
const getBookableSeatCount = (offer: RideOffer) => Math.max(0, offer.totalSeats - offer.blockedSeats.length);

const timeUntilStart = (offer: RideOffer) => {
  const departure = parseDeparture(offer.date, offer.time);
  const diffMs = departure.getTime() - Date.now();
  if (diffMs <= 0) return '00:00';
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const minutes = String(totalMinutes % 60).padStart(2, '0');
  return `${hours}:${minutes}`;
};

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

const activeSeatClass = (state: 'booked' | 'personal' | 'available') => {
  if (state === 'booked') return 'bg-[#ef4444] shadow-[0_4px_0_0_#991b1b] text-white';
  if (state === 'personal') return 'bg-[#facc15] shadow-[0_4px_0_0_#9f7900] text-black';
  return 'bg-[#22c55e] shadow-[0_4px_0_0_#166534] text-[#052e16] hover:bg-[#4ade80]';
};

const DriverImageBubble: React.FC<{
  src?: string;
  size?: string;
  borderClass?: string;
}> = ({ src, size = 'h-10 w-10', borderClass = 'border-secondary' }) => (
  <div className={`flex items-center justify-center overflow-hidden rounded-full border-2 ${borderClass} ${size} bg-night-surface-highest`}>
    {src ? (
      <img alt="Driver" className="h-full w-full object-cover" src={src} />
    ) : (
      <span className="material-symbols-outlined text-white">person</span>
    )}
  </div>
);

export const OwnerDashboard: React.FC = () => {
  const { user, trips, rideOffers, notifications, updateTripStatus, logout, publishRide, deleteRide, toggleSeatBlock, clearNotifications, updateUserProfile } = useApp();
  const [view, setView] = useState<OwnerView>('home');
  const [rideTab, setRideTab] = useState<RideTab>('upcoming');
  const [selectedOfferId, setSelectedOfferId] = useState<number | null>(null);
  const [draftBlockedSeats, setDraftBlockedSeats] = useState<number[]>([]);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'dirty' | 'saved' | 'unchanged'>('idle');
  const [dashboardRouteFilter, setDashboardRouteFilter] = useState('All Routes');
  const [editName, setEditName] = useState(user?.name || '');
  const [editMobile, setEditMobile] = useState(user?.mobile || '');
  const [editVehicleNo, setEditVehicleNo] = useState(user?.vehicleNo || '');
  const [editVehicleType, setEditVehicleType] = useState(user?.vehicleType || VEHICLES[0].type);
  const [editVehicleImage, setEditVehicleImage] = useState(user?.vehicleImage || user?.avatar || '');
  const [clock, setClock] = useState(() => Date.now());
  const [publishDraft, setPublishDraft] = useState<PublishDraft>(() => getNextFuturePublishDraft());
  const driverImage = user?.vehicleImage || user?.avatar;

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  const myRideOffers = useMemo(
    () =>
      rideOffers
        .filter((offer) => offer.driverId === user?.mobile)
        .sort((left, right) => parseDeparture(left.date, left.time).getTime() - parseDeparture(right.date, right.time).getTime()),
    [rideOffers, user?.mobile],
  );

  const marketplaceRideOffers = useMemo(
    () =>
      [...rideOffers]
        .filter((offer) => parseDeparture(offer.date, offer.time).getTime() >= clock)
        .sort((left, right) => parseDeparture(left.date, left.time).getTime() - parseDeparture(right.date, right.time).getTime()),
    [clock, rideOffers],
  );

  const myTrips = useMemo(() => trips.filter((trip) => trip.driverName === user?.name), [trips, user?.name]);
  const liveTrips = useMemo(() => myTrips.filter((trip) => trip.status !== 'COMPLETED' && trip.status !== 'CANCELLED'), [myTrips]);
  const completedTrips = useMemo(() => myTrips.filter((trip) => trip.status === 'COMPLETED'), [myTrips]);
  const archivedTrips = useMemo(
    () =>
      [...myTrips]
        .filter((trip) => trip.status === 'COMPLETED' || trip.status === 'CANCELLED')
        .sort((left, right) => parseDeparture(right.date, '11:59 PM').getTime() - parseDeparture(left.date, '11:59 PM').getTime()),
    [myTrips],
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

  const ownerNotifications = useMemo(
    () =>
      notifications.filter(
        (item) => item.audience === 'all' || (item.audience === 'owner' && (!item.userMobile || item.userMobile === user?.mobile)),
      ),
    [notifications, user?.mobile],
  );

  const dashboardRouteCounts = useMemo(() => {
    const counts = new Map<string, number>();

    marketplaceRideOffers.forEach((offer) => {
      const key = `${offer.from} → ${offer.to}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    });

    return ['All Routes', ...Array.from(counts.keys())];
  }, [marketplaceRideOffers]);

  const dashboardRouteCountMap = useMemo(() => {
    const counts = new Map<string, number>();

    marketplaceRideOffers.forEach((offer) => {
      const key = `${offer.from} → ${offer.to}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    });

    return counts;
  }, [marketplaceRideOffers]);

  const dashboardVisibleOffers = useMemo(() => {
    if (dashboardRouteFilter === 'All Routes') {
      return marketplaceRideOffers;
    }

    return marketplaceRideOffers.filter((offer) => `${offer.from} → ${offer.to}` === dashboardRouteFilter);
  }, [dashboardRouteFilter, marketplaceRideOffers]);

  const activeMyRideOffers = useMemo(
    () => myRideOffers.filter((offer) => parseDeparture(offer.date, offer.time).getTime() >= clock),
    [clock, myRideOffers],
  );

  const upcomingOffer = useMemo(
    () => activeMyRideOffers[0] || myRideOffers[0] || null,
    [activeMyRideOffers, myRideOffers],
  );

  useEffect(() => {
    if (selectedOfferId && !myRideOffers.some((offer) => offer.id === selectedOfferId)) {
      setSelectedOfferId(null);
    }
  }, [myRideOffers, selectedOfferId]);

  const selectedOffer = useMemo(() => myRideOffers.find((offer) => offer.id === selectedOfferId) || null, [myRideOffers, selectedOfferId]);

  const selectedVehicle = useMemo(
    () => VEHICLES.find((vehicle) => vehicle.type === selectedOffer?.vehicleType) || VEHICLES[0],
    [selectedOffer?.vehicleType],
  );

  useEffect(() => {
    setEditName(user?.name || '');
    setEditMobile(user?.mobile || '');
    setEditVehicleNo(user?.vehicleNo || '');
    setEditVehicleType(user?.vehicleType || VEHICLES[0].type);
    setEditVehicleImage(user?.vehicleImage || user?.avatar || '');
  }, [user?.avatar, user?.mobile, user?.name, user?.vehicleImage, user?.vehicleNo, user?.vehicleType]);

  useEffect(() => {
    setDraftBlockedSeats(selectedOffer?.blockedSeats || []);
    setSaveState('idle');
  }, [selectedOffer?.blockedSeats, selectedOffer?.id]);

  const visibleRideOffers = useMemo(() => {
    return myRideOffers.filter((offer) => {
      const isUpcoming = parseDeparture(offer.date, offer.time).getTime() >= clock;
      if (rideTab === 'upcoming') return isUpcoming;
      if (rideTab === 'past') return false;
      return true;
    });
  }, [clock, myRideOffers, rideTab]);

  useEffect(() => {
    if (view !== 'trips' || rideTab === 'past') {
      return;
    }

    const defaultOffer = visibleRideOffers.find((offer) => parseDeparture(offer.date, offer.time).getTime() >= clock) || null;
    const selectedVisible = visibleRideOffers.some(
      (offer) => offer.id === selectedOfferId && parseDeparture(offer.date, offer.time).getTime() >= clock,
    );

    if (!defaultOffer) {
      return;
    }

    if (!selectedVisible) {
      setSelectedOfferId(defaultOffer.id);
    }
  }, [clock, rideTab, selectedOfferId, view, visibleRideOffers]);

  const myRatingSummary = user?.name ? driverRatingMap.get(user.name) : undefined;
  const averageRatingValue = useMemo(() => {
    if (myRatingSummary) {
      return myRatingSummary.average;
    }

    if (myRideOffers.length === 0) return 5.0;
    return Number((myRideOffers.reduce((sum, offer) => sum + offer.rating, 0) / myRideOffers.length).toFixed(1));
  }, [myRatingSummary, myRideOffers]);
  const averageRatingLabel = myRatingSummary || myRideOffers.length > 0 ? averageRatingValue.toFixed(1) : 'NEW';
  const reviewCount = myRatingSummary?.count || 0;

  const totalFilledSeats = useMemo(
    () => myRideOffers.reduce((sum, offer) => sum + offer.bookedSeats.length, 0),
    [myRideOffers],
  );

  const getDriverRating = (driverName: string, fallback: number) => {
    const summary = driverRatingMap.get(driverName);
    return {
      average: summary?.average ?? fallback,
      count: summary?.count ?? 0,
    };
  };

  const nextTripAction = (status: string) => {
    if (status === 'BOOKED') return { label: 'Start Journey', next: 'EN_ROUTE' as const };
    if (status === 'EN_ROUTE') return { label: 'Mark Arrived', next: 'ARRIVED' as const };
    if (status === 'ARRIVED') return { label: 'Complete Trip', next: 'COMPLETED' as const };
    return null;
  };

  const openPublishModal = () => {
    setPublishDraft((current) => {
      const departure = parseDeparture(current.date, current.time);
      return departure.getTime() > Date.now() ? current : getNextFuturePublishDraft(current.from, current.to);
    });
    setShowPublishModal(true);
  };

  const handlePublish = async () => {
    if (publishDraft.from === publishDraft.to) {
      alert('Choose a different destination route.');
      return;
    }

    if (parseDeparture(publishDraft.date, publishDraft.time).getTime() <= Date.now()) {
      const nextDraft = getNextFuturePublishDraft(publishDraft.from, publishDraft.to);
      setPublishDraft(nextDraft);
      alert('Choose a future departure time. Past departures do not appear in the passenger marketplace.');
      return;
    }

    const newOffer = await publishRide({
      vehicleNo: user?.vehicleNo || '',
      vehicleType: user?.vehicleType || selectedVehicle.type,
      from: publishDraft.from,
      to: publishDraft.to,
      date: publishDraft.date,
      time: publishDraft.time,
      totalSeats: VEHICLES.find((vehicle) => vehicle.type === (user?.vehicleType || selectedVehicle.type))?.seats || 6,
    });

    if (!newOffer) {
      alert('This ride could not be published to the live marketplace. Please try again.');
      return;
    }

    setRideTab('upcoming');
    setSelectedOfferId(newOffer?.id || null);
    setShowPublishModal(false);
    setView('trips');
  };

  const toggleDraftSeat = (seat: number) => {
    if (!selectedOffer || selectedOffer.bookedSeats.includes(seat)) return;

    setDraftBlockedSeats((current) =>
      current.includes(seat) ? current.filter((item) => item !== seat) : [...current, seat].sort((left, right) => left - right),
    );
    setSaveState('dirty');
  };

  const saveSeatChanges = () => {
    if (!selectedOffer) return;

    const currentBlocked = new Set(selectedOffer.blockedSeats);
    const nextBlocked = new Set(draftBlockedSeats);
    const changedSeats = Array.from(new Set([...currentBlocked, ...nextBlocked])).filter(
      (seat) => currentBlocked.has(seat) !== nextBlocked.has(seat),
    );

    if (changedSeats.length === 0) {
      setSaveState('unchanged');
      return;
    }

    changedSeats.forEach((seat) => toggleSeatBlock(selectedOffer.id, seat));
    setSaveState('saved');
  };

  const loadVehicleImage = async (event: ChangeEvent<HTMLInputElement>) => {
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
      setEditVehicleImage(await fileToDataUrl(file));
    } catch {
      alert('That image could not be loaded. Please try another one.');
    } finally {
      event.target.value = '';
    }
  };

  const saveDriverProfile = async () => {
    const name = editName.trim();
    const mobile = editMobile.trim();
    const vehicleNo = editVehicleNo.trim().toUpperCase();

    if (!name || mobile.length < 10 || !vehicleNo) {
      alert('Enter your driver name, a valid mobile number, and vehicle plate.');
      return;
    }

    const result = await updateUserProfile({
      name,
      mobile,
      vehicleNo,
      vehicleType: editVehicleType,
      vehicleImage: editVehicleImage || undefined,
      avatar: editVehicleImage || undefined,
    });
    if (!result.ok) {
      alert(result.error || 'Driver details could not be saved right now.');
      return;
    }
    setView('profile');
  };

  const handleDeleteRide = (offer: RideOffer) => {
    const activeBookings = trips.filter(
      (trip) => trip.offerId === offer.id && trip.status !== 'COMPLETED' && trip.status !== 'CANCELLED',
    ).length;
    const confirmed =
      typeof window === 'undefined'
        ? true
        : window.confirm(
            `Delete ${offer.from} to ${offer.to} on ${formatDate(offer.date)} at ${offer.time}?${
              activeBookings > 0 ? ` This will cancel ${activeBookings} active booking${activeBookings === 1 ? '' : 's'}.` : ''
            }`,
          );

    if (!confirmed) {
      return;
    }

    const deleted = deleteRide(offer.id);
    if (deleted && selectedOfferId === offer.id) {
      setSelectedOfferId(null);
    }
  };

  const seatRows = buildRows(selectedVehicle.layout);

  const Header = () => (
    <header className="fixed top-0 z-50 w-full bg-night-bg px-6 py-4">
      <div className="mx-auto flex max-w-6xl items-center justify-between">
        <div className="flex items-center gap-4">
          {view === 'home' ? (
            <>
              <button
                onClick={() => setShowMobileFilters(true)}
                className="material-symbols-outlined text-white transition-transform active:scale-95 lg:hidden"
                aria-label="Open route filters"
              >
                menu
              </button>
              <div className="hidden h-6 w-6 lg:block" />
            </>
          ) : (
            <button
              onClick={openPublishModal}
              className="material-symbols-outlined text-white active:scale-95 transition-transform"
              aria-label="Publish new route"
            >
              add_circle
            </button>
          )}
          <BrandLockup className="max-w-[172px]" showCaption={false} size="xs" />
        </div>
        <DriverImageBubble borderClass="border-secondary" src={driverImage} />
      </div>
    </header>
  );

  const RouteFiltersPanel = ({ mobile = false }: { mobile?: boolean }) => (
    <div className={`rounded-[2rem] bg-[#2f2952] p-6 shadow-[0_8px_0_0_#17142a] ${mobile ? 'h-full rounded-none rounded-r-[2rem]' : ''}`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-headline text-2xl font-black text-white">Route Filters</h3>
          <p className="mt-2 text-sm text-white/65">All drivers can see every active posted ride on this marketplace board.</p>
        </div>
        {mobile && (
          <button
            onClick={() => setShowMobileFilters(false)}
            className="material-symbols-outlined rounded-full bg-[#241f43] p-2 text-white/80"
            aria-label="Close route filters"
          >
            close
          </button>
        )}
      </div>

      <div className="mt-6 space-y-3">
        {dashboardRouteCounts.map((route) => {
          const count = route === 'All Routes' ? marketplaceRideOffers.length : dashboardRouteCountMap.get(route) || 0;
          const isActive = route === dashboardRouteFilter;

          return (
            <button
              key={route}
              onClick={() => {
                setDashboardRouteFilter(route);
                if (mobile) {
                  setShowMobileFilters(false);
                }
              }}
              className={`flex w-full items-center justify-between rounded-2xl px-4 py-4 text-left transition-all ${
                isActive
                  ? 'bg-[#facc15] text-black shadow-[0_6px_0_0_#9f7900]'
                  : 'bg-[#241f43] text-white/75 hover:bg-[#2d2850]'
              }`}
            >
              <span className="font-headline text-lg font-bold">{route}</span>
              <span className={`text-sm font-bold ${isActive ? 'text-black/70' : 'text-white/40'}`}>({count})</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const DriverCommandPanel = () => (
    <section className="relative mb-8 overflow-hidden rounded-[2.6rem] border border-white/5 bg-[#1f1a3a] p-5 shadow-[0_12px_0_0_#100f19] sm:p-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(14,189,252,0.12),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(250,204,21,0.08),transparent_28%)]" />

      <div className="relative">
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="rounded-[2rem] border border-white/6 bg-[#29224b] p-5 shadow-[0_8px_0_0_#17142a]">
            <div className="flex items-start gap-4">
              <DriverImageBubble borderClass="border-[#facc15]" size="h-20 w-20" src={driverImage} />
              <div className="min-w-0 flex-1">
                <p className="font-label text-[11px] uppercase tracking-[0.28em] text-[#0ebdfc]">COMMAND CENTER</p>
                <h2 className="mt-2 truncate font-headline text-4xl font-black tracking-tight text-white">{user?.name || 'Driver'}</h2>
                <div className="mt-3 inline-flex max-w-full items-center rounded-full border border-[#facc15]/35 bg-[#342c5a] px-4 py-1 text-xs font-bold text-[#facc15]">
                  V2.1 MARKETPLACE READY
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <button
                onClick={openPublishModal}
                className="flex min-h-[64px] items-center justify-center gap-2 rounded-[1.4rem] bg-[#facc15] px-5 py-4 font-headline text-lg font-bold text-black shadow-[0_6px_0_0_#9f7900] transition-all active:translate-y-1 active:shadow-[0_3px_0_0_#9f7900]"
              >
                <span className="material-symbols-outlined">add</span>
                New Ride
              </button>
              <div className="flex min-h-[64px] items-center gap-3 rounded-[1.4rem] border border-[#0ebdfc]/20 bg-[#16253c] px-5 py-4 text-sm text-[#d7f5ff]">
                <span className="material-symbols-outlined text-[#0ebdfc]" style={{ fontVariationSettings: "'FILL' 1" }}>
                  verified
                </span>
                <div>
                  <p className="font-semibold text-white">System Active</p>
                  <p className="text-xs text-[#9cdaf0]">Marketplace online</p>
                </div>
              </div>
            <div className="flex min-h-[64px] items-center gap-3 rounded-[1.4rem] border border-white/10 bg-[#2b2649] px-5 py-4 text-sm text-white/80 sm:col-span-2 xl:col-span-1">
              <span className="material-symbols-outlined text-[#9B5DE5]" style={{ fontVariationSettings: "'FILL' 1" }}>
                route
              </span>
              <div>
                <p className="font-semibold text-white">{marketplaceRideOffers.length} live rides</p>
                <p className="text-xs text-white/45">Past departures close automatically</p>
              </div>
            </div>
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/6 bg-[#29224b] p-5 shadow-[0_8px_0_0_#17142a]">
            <p className="font-label text-[11px] uppercase tracking-[0.28em] text-[#0ebdfc]">CURRENT VEHICLE</p>
            <div className="mt-4 flex items-center gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[1.5rem] border border-white/10 bg-[#373252]">
                {driverImage ? (
                  <img alt={user?.vehicleNo || 'Vehicle'} className="h-full w-full object-cover" src={driverImage} />
                ) : (
                  <span className="material-symbols-outlined text-5xl text-white/45">directions_car</span>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate font-headline text-3xl font-black text-white">{user?.vehicleNo || 'NO PLATE'}</p>
                <p className="mt-1 text-sm text-white/65">{user?.vehicleType || 'Vehicle profile pending'}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-2 rounded-full bg-[#1c3c2e] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#4ade80]">
                    <span className="h-2 w-2 rounded-full bg-[#4ade80]" />
                    Driver Ready
                  </div>
                  <div className="inline-flex items-center gap-1 rounded-full bg-[#1f1a3a] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FEE440]">
                    <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>
                      star
                    </span>
                    {averageRatingLabel}
                  </div>
                </div>
                <p className="mt-2 text-xs text-white/45">
                  {reviewCount > 0 ? `${reviewCount} passenger review${reviewCount === 1 ? '' : 's'}` : 'Waiting for first passenger feedback'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-3 grid-cols-3">
          <div className="rounded-[1.5rem] border border-white/6 bg-[#2f2952] p-4 shadow-[0_6px_0_0_#17142a]">
            <p className="text-[10px] uppercase tracking-[0.24em] text-white/50">My Active</p>
            <p className="mt-2 font-headline text-3xl font-black text-white sm:text-4xl">{activeMyRideOffers.length}</p>
          </div>
          <div className="rounded-[1.5rem] border border-white/6 bg-[#2f2952] p-4 shadow-[0_6px_0_0_#17142a]">
            <p className="text-[10px] uppercase tracking-[0.24em] text-white/50">Rating</p>
            <p className="mt-2 font-headline text-3xl font-black text-[#0ebdfc] sm:text-4xl">{averageRatingLabel}</p>
          </div>
          <div className="rounded-[1.5rem] border border-white/6 bg-[#2f2952] p-4 shadow-[0_6px_0_0_#17142a]">
            <p className="text-[10px] uppercase tracking-[0.24em] text-white/50">Booked</p>
            <p className="mt-2 font-headline text-3xl font-black text-[#4ade80] sm:text-4xl">{totalFilledSeats}</p>
          </div>
        </div>
      </div>
    </section>
  );

  const DashboardView = () => (
    <div className="min-h-screen bg-night-bg text-white pb-32">
      <Header />
      <main className="mx-auto max-w-6xl px-5 pb-32 pt-24 sm:px-6">
        <section className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <aside className="hidden lg:block">
            <RouteFiltersPanel />
          </aside>

          <div>
            <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h3 className="font-headline text-3xl font-black text-white">Available Rides</h3>
                <p className="text-sm text-white/65">Only active upcoming rides</p>
              </div>
              <div className="text-sm text-white/55">
                {dashboardVisibleOffers.length} rides visible • {new Set(marketplaceRideOffers.map((offer) => offer.driverId)).size} drivers live
              </div>
            </div>

            <div className="mb-4 flex items-center justify-between gap-3 rounded-[1.6rem] bg-[#1f1a3a] p-4 shadow-[0_6px_0_0_#100f19] lg:hidden">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-white/45">Active Route Filter</p>
                <p className="mt-1 font-headline text-xl font-bold text-white">{dashboardRouteFilter}</p>
              </div>
              <button
                onClick={() => setShowMobileFilters(true)}
                className="flex items-center gap-2 rounded-full bg-[#facc15] px-4 py-3 font-headline text-sm font-bold text-black shadow-[0_6px_0_0_#9f7900] active:translate-y-1 active:shadow-[0_3px_0_0_#9f7900]"
              >
                <span className="material-symbols-outlined text-base">tune</span>
                Filters
              </button>
            </div>

            <div className="space-y-4">
              {dashboardVisibleOffers.map((offer) => {
                const routeKey = `${offer.from} → ${offer.to}`;
                const meta = getRouteMeta(offer.from, offer.to);
                const seatsBooked = offer.bookedSeats.length;
                const bookableSeats = getBookableSeatCount(offer);
                const isMine = offer.driverId === user?.mobile;
                const rating = getDriverRating(offer.driverName, offer.rating);
                const driverCardImage = offer.driverImage || (isMine ? driverImage : undefined);
                const driverMobile = /^\d{10}$/.test(offer.driverId) ? offer.driverId : 'Listed driver';

                return (
                  <div key={offer.id} className="rounded-[2rem] bg-[#2f2952] p-5 shadow-[0_8px_0_0_#17142a]">
                    <div className="flex flex-col gap-5 xl:flex-row xl:items-center">
                      <div className="flex min-w-[110px] shrink-0 items-start gap-3 xl:block xl:text-center">
                        <div className="font-headline text-4xl font-black text-white">{offer.time.split(' ')[0]}</div>
                        <div className="text-sm font-bold uppercase tracking-[0.22em] text-white/45">{offer.time.split(' ')[1]}</div>
                        <div className="text-sm font-bold text-white/45 xl:mt-1">{new Date(`${offer.date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</div>
                      </div>

                      <div className="min-w-0 flex-1 rounded-[1.6rem] border border-white/5 bg-[#343056] px-5 py-4">
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-3">
                              <h4 className="font-headline text-2xl font-black text-white">
                                {offer.from} <span className="text-white/35">→</span> {offer.to}
                              </h4>
                              <span className="rounded-full border border-white/10 bg-[#241f43] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.22em] text-[#0ebdfc]">
                                {routeKey}
                              </span>
                              {isMine && (
                                <span className="rounded-full bg-[#9B5DE5] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.22em] text-white">
                                  My Ride
                                </span>
                              )}
                            </div>

                            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-white/70">
                              <DriverImageBubble borderClass={isMine ? 'border-[#facc15]' : 'border-white/10'} size="h-12 w-12" src={driverCardImage} />
                              <span className="font-headline text-lg font-bold text-white">{offer.driverName.toUpperCase()}</span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#1f1a3a] px-3 py-1 text-[11px] font-bold text-[#FEE440]">
                                <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>
                                  star
                                </span>
                                {rating.average.toFixed(1)}
                              </span>
                              <span className="text-white/40">{rating.count > 0 ? `${rating.count} review${rating.count === 1 ? '' : 's'}` : 'No feedback yet'}</span>
                              <span>{offer.vehicleNo}</span>
                              <span>{driverMobile}</span>
                              <span>{offer.vehicleType}</span>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-white/55">
                              <span className="flex items-center gap-1">
                                <span className="material-symbols-outlined text-base text-[#facc15]">calendar_today</span>
                                {formatDate(offer.date)}
                              </span>
                              <span>{meta.distance}</span>
                              <span>{meta.weather}</span>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-end gap-5 xl:items-center">
                            <div className="text-right">
                              <p className="text-xs uppercase tracking-[0.22em] text-white/45">Booked</p>
                              <div className="mt-1 flex items-end justify-end gap-1">
                                <span className="font-headline text-4xl font-black text-[#4ade80]">{seatsBooked}</span>
                                <span className="pb-1 text-lg text-white/40">/{bookableSeats}</span>
                              </div>
                              <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-white/35">bookable</p>
                            </div>

                            {isMine && (
                              <div className="flex flex-col gap-3 sm:flex-row">
                                <button
                                  onClick={() => {
                                    setSelectedOfferId(offer.id);
                                    setView('trips');
                                  }}
                                  className="rounded-full bg-[#f15bb5] px-5 py-3 font-headline text-sm font-bold text-[#2a0920] shadow-[0_6px_0_0_#8f2f6b] transition-all active:translate-y-1 active:shadow-[0_3px_0_0_#8f2f6b]"
                                >
                                  Manage Ride
                                </button>
                                <button
                                  onClick={() => handleDeleteRide(offer)}
                                  className="rounded-full bg-[#ef4444] px-5 py-3 font-headline text-sm font-bold text-white shadow-[0_6px_0_0_#991b1b] transition-all active:translate-y-1 active:shadow-[0_3px_0_0_#991b1b]"
                                >
                                  Delete Ride
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {dashboardVisibleOffers.length === 0 && (
                <div className="rounded-[2rem] border border-dashed border-white/10 bg-[#1a1730] p-10 text-center shadow-[0_8px_0_0_#17142a]">
                  <h4 className="font-headline text-2xl font-bold text-white">No rides under this route yet</h4>
                  <p className="mt-2 text-sm text-white/60">Switch the filter or publish a new route to bring it live on the board.</p>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );

  const OccupancyManagerPanel = () => {
    if (!selectedOffer || isOfferPast(selectedOffer)) {
      return null;
    }

    const bookableSeats = getBookableSeatCount(selectedOffer);
    const useCrystaMatrix = selectedVehicle.seats === 7 && selectedVehicle.layout.join(',') === '1,3,3';
    const seatStateFor = (seat: number) =>
      selectedOffer.bookedSeats.includes(seat) ? 'booked' : draftBlockedSeats.includes(seat) ? 'personal' : 'available';
    const seatLabelTone = (state: 'booked' | 'personal' | 'available') =>
      state === 'booked' ? 'text-[#ef4444]' : state === 'personal' ? 'text-[#facc15]' : 'text-[#22c55e]';
    const crystaSeatLabel = (seat: number) => {
      if (seat === 1) return 'F1';
      if (seat <= 4) return `M${seat - 1}`;
      return `B${seat - 4}`;
    };

    const renderSeatToggle = (seat: number, label: string, sizeClass = 'h-14 w-14') => {
      const state = seatStateFor(seat);

      return (
        <div key={seat} className="relative flex flex-col items-center">
          <button
            onClick={() => toggleDraftSeat(seat)}
            className={`flex ${sizeClass} items-center justify-center rounded-[1.1rem] transition-all active:scale-95 ${activeSeatClass(state)}`}
          >
            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
              {state === 'personal' ? 'work' : state === 'booked' ? 'person' : 'add'}
            </span>
          </button>
          <span className={`mt-2 font-label text-[9px] uppercase tracking-[0.24em] ${seatLabelTone(state)}`}>{label}</span>
        </div>
      );
    };

    return (
      <div className="mt-6 rounded-[1.8rem] border border-white/6 bg-night-surface-high p-5 shadow-[0_6px_0_0_#17142a]">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="font-headline text-2xl font-bold text-white">Occupancy Manager</h4>
            <p className="text-sm text-night-text-muted">Block personal seats only for this posted ride.</p>
          </div>
          <span className="rounded-full bg-[#241f43] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.24em] text-[#0ebdfc]">
            {selectedOffer.vehicleType} • {bookableSeats} bookable seats
          </span>
        </div>

        <div className="mb-5 grid grid-cols-3 gap-3">
          {[
            { label: 'Booked', color: 'bg-[#ef4444]' },
            { label: 'Personal', color: 'bg-[#facc15]' },
            { label: 'Available', color: 'bg-[#22c55e]' },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-night-surface-low p-3 text-center">
              <div className={`mx-auto mb-2 h-5 w-5 rounded-full ${item.color}`} />
              <span className="font-label text-[9px] uppercase tracking-wider text-night-text-muted">{item.label}</span>
            </div>
          ))}
        </div>

        <div className="rounded-[2rem] bg-night-surface-low p-4">
          {useCrystaMatrix ? (
            <div className="mx-auto max-w-[340px] rounded-[2.2rem] border border-white/5 bg-[#151517] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
              <div className="mb-5 grid grid-cols-2 gap-4">
                <div className="rounded-[1.5rem] border border-white/5 bg-[#1d1d22] px-4 py-3">
                  <div className="mb-3 text-center font-label text-[10px] uppercase tracking-[0.24em] text-white/45">Front Cabin</div>
                  <div className="flex justify-center">{renderSeatToggle(1, crystaSeatLabel(1))}</div>
                </div>

                <div className="rounded-[1.5rem] border border-white/5 bg-[#1d1d22] px-4 py-3">
                  <div className="mb-3 text-center font-label text-[10px] uppercase tracking-[0.24em] text-white/45">Driver Corner</div>
                  <div className="flex flex-col items-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-[1.2rem] border border-[#facc15]/30 bg-[#2b2649] shadow-[0_6px_0_0_#17142a]">
                      <span className="material-symbols-outlined text-3xl text-[#facc15]">steering_wheel_heat</span>
                    </div>
                    <span className="mt-2 font-label text-[10px] uppercase tracking-[0.24em] text-[#facc15]">Driver</span>
                  </div>
                </div>
              </div>

              <div className="mb-5 rounded-[1.5rem] border border-white/5 bg-[#1d1d22] px-4 py-3">
                <div className="mb-3 text-center font-label text-[10px] uppercase tracking-[0.24em] text-white/45">Middle Row</div>
                <div className="grid grid-cols-3 gap-4">
                  {[2, 3, 4].map((seat) => renderSeatToggle(seat, crystaSeatLabel(seat)))}
                </div>
              </div>

              <div className="rounded-[1.5rem] border border-white/5 bg-[#1d1d22] px-4 py-3">
                <div className="mb-3 text-center font-label text-[10px] uppercase tracking-[0.24em] text-white/45">Back Row</div>
                <div className="grid grid-cols-3 gap-4">
                  {[5, 6, 7].map((seat) => renderSeatToggle(seat, crystaSeatLabel(seat)))}
                </div>
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-[320px] flex-col gap-6">
              <div className="grid grid-cols-2 gap-10">
                <div className="flex flex-col items-start gap-2">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-night-outline bg-night-surface-highest">
                    <span className="material-symbols-outlined text-white/35">steering_wheel_heat</span>
                  </div>
                  <span className="font-label text-[8px] uppercase tracking-widest text-night-text-muted">Driver</span>
                </div>
                <div className="flex justify-end">
                  {seatRows[0]?.map((seat) => renderSeatToggle(seat, getSeatLabel(seat, selectedVehicle.layout), 'h-12 w-12'))}
                </div>
              </div>

              {seatRows.slice(1).map((row, rowIndex) => (
                <div key={`manager-row-${rowIndex}`} className={`grid ${row.length === 2 ? 'grid-cols-2 gap-10' : 'grid-cols-3 gap-4'}`}>
                  {row.map((seat) => renderSeatToggle(seat, getSeatLabel(seat, selectedVehicle.layout), row.length === 3 ? 'h-12 w-11' : 'h-12 w-12'))}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-8 flex flex-col gap-4">
          <button
            onClick={saveSeatChanges}
            className="flex w-full items-center justify-center gap-3 rounded-full bg-[#9B5DE5] py-4 font-headline text-lg font-bold text-white shadow-[0_6px_0_0_#440080] active:translate-y-1 active:shadow-none"
          >
            <span className="material-symbols-outlined">save</span>
            Save Occupancy
          </button>
          <p className="text-center font-label text-[10px] uppercase tracking-widest text-night-text-muted">
            Tap available seats to mark them for personal use and prevent new bookings.
          </p>
          {saveState !== 'idle' && (
            <p className={`text-center text-xs font-bold uppercase tracking-widest ${saveState === 'saved' ? 'text-[#0ebdfc]' : saveState === 'dirty' ? 'text-[#F15BB5]' : 'text-night-text-muted'}`}>
              {saveState === 'saved' ? 'Seat layout saved to the marketplace' : saveState === 'dirty' ? 'Unsaved seat changes ready' : 'No seat changes to save'}
            </p>
          )}
        </div>
      </div>
    );
  };

  const TripsView = () => (
    <div className="min-h-screen bg-night-bg text-white pb-32">
      <Header />
      <main className="mx-auto max-w-6xl px-5 pb-32 pt-24 sm:px-6">
        <DriverCommandPanel />

        <section className="mb-8">
          <h2 className="font-headline text-5xl font-bold leading-none tracking-tighter text-white">My Trips</h2>
          <p className="mt-2 text-sm text-night-text-muted">Manage your published journeys across the Himalayas.</p>
        </section>

        <div className="mb-10 flex gap-4 overflow-x-auto pb-2 no-scrollbar">
          {[
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'past', label: 'Past Rides' },
            { id: 'all', label: 'All Routes' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setRideTab(tab.id as RideTab)}
              className={`whitespace-nowrap rounded-full px-8 py-3 font-label text-xs font-bold uppercase tracking-widest transition-all ${
                rideTab === tab.id
                  ? 'bg-[#9B5DE5] text-white shadow-[0_6px_0_0_#6f3bc0]'
                  : 'border border-white/6 bg-night-surface-highest text-night-text-muted'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {rideTab === 'past' ? (
          <div className="mx-auto max-w-4xl space-y-6">
            {archivedTrips.map((trip) => {
              const ticketVehicle = VEHICLES.find((vehicle) => vehicle.type === trip.vehicleType) || VEHICLES[0];
              const seatLabel = getSeatLabel(trip.seats[0], ticketVehicle.layout);
              return (
                <div key={`archived-${trip.id}`} className="rounded-[2rem] bg-night-surface-low p-6 shadow-[8px_8px_0_0_#1f2020]">
                  <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
                    <div>
                      <div className="mb-3 flex flex-wrap items-center gap-3">
                        <span
                          className={`rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-[0.22em] ${
                            trip.status === 'COMPLETED' ? 'bg-[#0ebdfc] text-[#031c28]' : 'bg-[#ef4444] text-white'
                          }`}
                        >
                          {trip.status}
                        </span>
                        <span className="text-sm font-bold text-night-text-muted">{formatDate(trip.date)}</span>
                      </div>
                      <h3 className="font-headline text-3xl font-bold text-white">
                        {trip.from} <span className="text-white/35">→</span> {trip.to}
                      </h3>
                      <p className="mt-2 text-sm text-white/70">
                        Passenger: <span className="font-bold text-white">{trip.passengerId}</span> • Seat {seatLabel} • {trip.vehicleType}
                      </p>
                    </div>

                    <div className="rounded-[1.4rem] border border-white/6 bg-night-surface-highest px-5 py-4 text-right">
                      <p className="text-[10px] uppercase tracking-[0.24em] text-white/45">Trip Outcome</p>
                      <p className={`mt-2 font-headline text-2xl font-black ${trip.status === 'COMPLETED' ? 'text-[#0ebdfc]' : 'text-[#ef4444]'}`}>
                        {trip.status === 'COMPLETED' ? 'Completed' : 'Cancelled'}
                      </p>
                      {typeof trip.userRating === 'number' && trip.userRating > 0 && (
                        <p className="mt-2 text-sm font-bold text-[#FEE440]">{trip.userRating} / 5 passenger rating</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {archivedTrips.length === 0 && (
              <div className="rounded-[2rem] border border-dashed border-white/10 bg-night-surface-low p-10 text-center">
                <h4 className="font-headline text-2xl font-bold text-white">No completed rides yet</h4>
                <p className="mt-2 text-sm text-night-text-muted">Completed and cancelled bookings will appear here once a journey is closed.</p>
              </div>
            )}
          </div>
        ) : (
          <div className="mx-auto max-w-4xl space-y-6">
            {visibleRideOffers.map((offer) => {
              const meta = getRouteMeta(offer.from, offer.to);
              const bookableSeats = getBookableSeatCount(offer);
              const completedRide = parseDeparture(offer.date, offer.time).getTime() < clock;
              const occupancyOpen = selectedOfferId === offer.id && !completedRide;
              const offerBookings = trips
                .filter((trip) => trip.offerId === offer.id && trip.status !== 'CANCELLED')
                .sort((left, right) => left.createdAt - right.createdAt);
              const activeOfferBookings = offerBookings.filter((trip) => trip.status !== 'COMPLETED');
              const leadBooking = activeOfferBookings[0] || null;
              const routeAction = leadBooking ? nextTripAction(leadBooking.status) : null;
              const offerVehicle = VEHICLES.find((vehicle) => vehicle.type === offer.vehicleType) || VEHICLES[0];

              return (
                <div key={offer.id} className="relative overflow-hidden rounded-[2rem] bg-night-surface-low shadow-[8px_8px_0_0_#1f2020]">
                  <div
                    className={`absolute right-4 top-4 rounded-full px-3 py-1 ${
                      completedRide ? 'bg-[#3c3c48]' : offer.bookedSeats.length >= Math.max(1, offer.totalSeats - 1) ? 'bg-[#9B5DE5]' : 'bg-[#0ebdfc]'
                    }`}
                  >
                    <span className="font-label text-[10px] font-black uppercase tracking-tight text-white">
                      {completedRide ? 'Completed Ride' : offer.bookedSeats.length >= Math.max(1, offer.totalSeats - 1) ? 'Filling Fast' : 'Confirmed'}
                    </span>
                  </div>

                  <div className="p-6">
                    <div className="flex flex-col gap-6 md:flex-row md:items-center">
                      <div className="flex-1">
                        <div className="mb-4 flex items-center gap-3">
                          <span className="material-symbols-outlined text-[#9B5DE5]">calendar_today</span>
                          <span className="font-label text-sm font-bold text-night-text-muted">
                            {formatDate(offer.date)} • {offer.time}
                          </span>
                        </div>

                        <div className="space-y-4">
                          <div className="flex items-start gap-4">
                            <div className="flex flex-col items-center">
                              <div className="h-3 w-3 rounded-full bg-[#9B5DE5]" />
                              <div className="my-1 h-10 w-[2px] bg-night-outline" />
                            </div>
                            <div className="-mt-1 flex-1">
                              <p className="font-label text-[10px] uppercase tracking-widest text-night-text-muted">Pickup</p>
                              <h3 className="font-headline text-3xl font-bold text-white">{offer.from}</h3>
                            </div>
                          </div>
                          <div className="flex items-start gap-4">
                            <div className="flex flex-col items-center">
                              <div className="h-3 w-3 rounded-full border-2 border-[#0ebdfc]" />
                            </div>
                            <div className="-mt-1 flex-1">
                              <p className="font-label text-[10px] uppercase tracking-widest text-night-text-muted">Destination</p>
                              <h3 className="font-headline text-3xl font-bold text-white">{offer.to}</h3>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="min-w-[180px] border-t border-night-outline pt-6 md:border-l md:border-t-0 md:pl-8 md:pt-0">
                        <div className="mb-3 flex items-center gap-2">
                          <span className="material-symbols-outlined text-[#0ebdfc]">airline_seat_recline_extra</span>
                          <span className="text-sm font-bold text-white">
                            {offer.bookedSeats.length} / {bookableSeats} Bookable Seats
                          </span>
                        </div>
                        <div className="mb-5 flex items-center gap-2">
                          <span className="material-symbols-outlined text-[#9B5DE5]">distance</span>
                          <span className="text-sm font-bold text-white">{meta.distance} Journey</span>
                        </div>
                        <div className="space-y-3">
                          {completedRide ? (
                            <div className="rounded-full bg-night-surface-highest px-4 py-3 text-center font-label text-[11px] font-bold uppercase tracking-[0.22em] text-night-text-muted">
                              Occupancy Closed
                            </div>
                          ) : (
                            <>
                              <button
                                onClick={() => setSelectedOfferId(offer.id)}
                                className="w-full rounded-full bg-[#9B5DE5] py-3 font-headline text-sm font-bold text-white shadow-[0_4px_0_0_#440080] active:translate-y-1 active:shadow-none"
                              >
                                Manage Booking
                              </button>
                              <button
                                onClick={() => handleDeleteRide(offer)}
                                className="w-full rounded-full bg-[#ef4444] py-3 font-headline text-sm font-bold text-white shadow-[0_4px_0_0_#991b1b] active:translate-y-1 active:shadow-none"
                              >
                                Delete Ride
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {offerBookings.length > 0 && (
                      <div className="mt-6 rounded-[1.6rem] border border-white/6 bg-night-surface-highest p-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <p className="text-[10px] uppercase tracking-[0.24em] text-white/45">Passenger Bookings</p>
                            <h5 className="mt-1 font-headline text-xl font-bold text-white">
                              {activeOfferBookings.length} active booking{activeOfferBookings.length === 1 ? '' : 's'}
                            </h5>
                          </div>
                          {routeAction && leadBooking && (
                            <button
                              onClick={() => updateTripStatus(leadBooking.id, routeAction.next)}
                              className="rounded-full bg-[#f15bb5] px-5 py-3 font-headline text-sm font-bold text-[#2a0920] shadow-[0_6px_0_0_#8f2f6b] active:translate-y-1 active:shadow-[0_3px_0_0_#8f2f6b]"
                            >
                              {routeAction.label}
                            </button>
                          )}
                        </div>

                        <div className="mt-4 space-y-3">
                          {offerBookings.map((trip) => (
                            <div key={trip.id} className="flex flex-col gap-3 rounded-[1.2rem] bg-night-surface-low px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                              <div>
                                <p className="font-headline text-lg font-bold text-white">{trip.passengerId}</p>
                                <p className="text-sm text-white/60">
                                  Seat {getSeatLabel(trip.seats[0], offerVehicle.layout)} • {trip.vehicleNo}
                                </p>
                              </div>
                              <span
                                className={`rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-[0.22em] ${
                                  trip.status === 'BOOKED'
                                    ? 'bg-[#9B5DE5] text-white'
                                    : trip.status === 'EN_ROUTE'
                                      ? 'bg-[#0ebdfc] text-[#031c28]'
                                      : trip.status === 'ARRIVED'
                                        ? 'bg-[#facc15] text-black'
                                        : 'bg-[#1f1a3a] text-white/60'
                                }`}
                              >
                                {trip.status.replace('_', ' ')}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {occupancyOpen && <OccupancyManagerPanel />}
                  </div>
                </div>
              );
            })}

            <button
              onClick={openPublishModal}
              className="flex w-full flex-col items-center justify-center rounded-[2rem] border-4 border-dashed border-night-surface-highest px-10 py-12 text-center opacity-70 transition-opacity hover:opacity-100"
            >
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-night-surface-highest">
                <span className="material-symbols-outlined text-3xl text-[#9B5DE5]">add_circle</span>
              </div>
              <h4 className="font-headline text-2xl font-bold text-white">Publish New Route</h4>
              <p className="mt-1 max-w-[240px] text-sm text-night-text-muted">Create a new journey and start accepting explorers.</p>
            </button>
          </div>
        )}
      </main>
    </div>
  );
  const DriveView = () => (
    <div className="min-h-screen bg-night-bg text-white pb-32">
      <Header />
      <main className="mx-auto max-w-md px-6 pb-32 pt-24">
        <section className="mb-10 text-center">
          <h2 className="font-headline text-5xl font-bold tracking-tight text-white">Occupancy Manager</h2>
          {selectedOffer ? (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-night-surface-high px-4 py-1">
              <span className="h-2 w-2 rounded-full bg-[#0ebdfc]" />
              <p className="font-label text-[10px] uppercase tracking-widest text-night-text-muted">
                {selectedOffer.vehicleType} • {selectedOffer.totalSeats} Seater
              </p>
            </div>
          ) : (
            <p className="mt-2 text-sm text-night-text-muted">Publish a route first to start managing occupancy.</p>
          )}
        </section>

        <section className="mb-12 grid grid-cols-3 gap-3">
          {[
            { label: 'Booked', color: 'bg-[#9B5DE5]' },
            { label: 'Personal', color: 'bg-[#9B5DE5]' },
            { label: 'Available', color: 'bg-[#1f2020]' },
          ].map((item) => (
            <div key={item.label} className="flex flex-col items-center gap-2 rounded-xl bg-night-surface-low p-4">
              <div className={`h-6 w-6 rounded-full ${item.color}`} />
              <span className="font-label text-[9px] uppercase tracking-wider text-night-text-muted">{item.label}</span>
            </div>
          ))}
        </section>

        {selectedOffer ? (
          <>
            <section className="relative mx-auto aspect-[1/2] w-full max-w-[280px] rounded-[4rem_4rem_2rem_2rem] border-[8px] border-night-surface-high bg-night-surface-low p-8 shadow-2xl">
              <div className="absolute left-1/2 top-4 h-4 w-[80%] -translate-x-1/2 rounded-full bg-night-surface-highest opacity-50" />
              <div className="flex h-full flex-col gap-10">
                <div className="mt-6 grid grid-cols-2 gap-12">
                  <div className="relative">
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-night-outline bg-night-surface-highest">
                      <span className="material-symbols-outlined text-white/40">steering_wheel_heat</span>
                    </div>
                    <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 font-label text-[8px] uppercase text-night-text-muted">Pilot</span>
                  </div>
                  <div className="flex justify-end">
                    {seatRows[0]?.map((seat) => {
                      const state = selectedOffer.bookedSeats.includes(seat)
                        ? 'booked'
                        : draftBlockedSeats.includes(seat)
                          ? 'personal'
                          : 'available';
                      return (
                        <div key={seat} className="relative">
                          <button
                            onClick={() => toggleDraftSeat(seat)}
                            className={`flex h-14 w-14 items-center justify-center rounded-xl transition-all active:scale-95 ${activeSeatClass(state)}`}
                          >
                            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
                              {state === 'personal' ? 'work' : state === 'booked' ? 'person' : 'add'}
                            </span>
                          </button>
                          <span className={`absolute -bottom-6 left-1/2 -translate-x-1/2 font-label text-[8px] uppercase ${state === 'booked' ? 'text-[#F15BB5]' : state === 'personal' ? 'text-[#9B5DE5]' : 'text-night-text-muted'}`}>
                            {getSeatLabel(seat, selectedVehicle.layout)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {seatRows.slice(1).map((row, rowIndex) => (
                  <div
                    key={`row-${rowIndex}`}
                    className={`grid ${row.length === 2 ? 'grid-cols-2 gap-12' : row.length === 3 ? 'grid-cols-3 gap-4' : 'grid-cols-1'} ${rowIndex === seatRows.length - 2 ? 'mt-4' : ''}`}
                  >
                    {row.map((seat) => {
                      const state = selectedOffer.bookedSeats.includes(seat)
                        ? 'booked'
                        : draftBlockedSeats.includes(seat)
                          ? 'personal'
                          : 'available';
                      return (
                        <div key={seat} className="relative mx-auto">
                          <button
                            onClick={() => toggleDraftSeat(seat)}
                            className={`flex ${row.length === 3 ? 'h-14 w-12' : 'h-14 w-14'} items-center justify-center rounded-xl transition-all active:scale-95 ${activeSeatClass(state)}`}
                          >
                            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
                              {state === 'personal' ? 'work' : state === 'booked' ? 'person' : 'add'}
                            </span>
                          </button>
                          <span className={`absolute -bottom-6 left-1/2 -translate-x-1/2 font-label text-[8px] uppercase ${state === 'booked' ? 'text-[#F15BB5]' : state === 'personal' ? 'text-[#9B5DE5]' : 'text-night-text-muted'}`}>
                            {getSeatLabel(seat, selectedVehicle.layout)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-16 flex flex-col gap-4">
              <button
                onClick={saveSeatChanges}
                className="flex w-full items-center justify-center gap-3 rounded-full bg-[#9B5DE5] py-5 font-headline text-2xl font-bold text-white shadow-[0_6px_0_0_#440080] active:translate-y-1 active:shadow-none"
              >
                <span className="material-symbols-outlined">save</span>
                SAVE CHANGES
              </button>
              <p className="px-8 text-center font-label text-[10px] uppercase tracking-widest text-night-text-muted">
                Tapping available seats will mark them for personal use and prevent new bookings.
              </p>
              {saveState !== 'idle' && (
                <p className={`text-center text-xs font-bold uppercase tracking-widest ${saveState === 'saved' ? 'text-[#0ebdfc]' : saveState === 'dirty' ? 'text-[#F15BB5]' : 'text-night-text-muted'}`}>
                  {saveState === 'saved' ? 'Seat layout saved to the marketplace' : saveState === 'dirty' ? 'Unsaved seat changes ready' : 'No seat changes to save'}
                </p>
              )}
            </section>
          </>
        ) : (
          <section className="rounded-[2rem] border border-dashed border-white/10 bg-night-surface-low p-10 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-night-surface-highest">
              <span className="material-symbols-outlined text-3xl text-[#9B5DE5]">directions_car</span>
            </div>
            <h3 className="font-headline text-2xl font-bold text-white">No route selected</h3>
            <p className="mt-2 text-sm text-night-text-muted">Publish a route or open one from your trip list to manage occupancy.</p>
            <button
              onClick={openPublishModal}
              className="mt-6 rounded-full bg-[#F15BB5] px-6 py-3 font-headline text-sm font-bold text-[#2a0920] shadow-[0_6px_0_0_#8f2f6b]"
            >
              Publish Route
            </button>
          </section>
        )}
      </main>
    </div>
  );

  const AlertsView = () => (
    <div className="min-h-screen bg-night-bg text-white pb-32">
      <Header />
      <main className="mx-auto max-w-md px-6 pb-32 pt-24">
        <div className="mb-10">
          <h2 className="font-headline text-5xl font-bold tracking-tight text-white">Alerts</h2>
          <p className="mt-2 text-lg text-night-text-muted">Command-center updates for routes, seats, and bookings.</p>
        </div>

        <div className="space-y-6">
          {ownerNotifications.map((item) => {
            const style = notificationStyles[item.tone];
            return (
              <div key={item.id} className="relative">
                <div className={`absolute inset-0 translate-x-1 translate-y-1 rounded-xl ${style.shadow}`} />
                <div className="relative flex items-start gap-4 rounded-xl bg-night-surface-high p-6">
                  <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${style.iconWrap}`}>
                    <span className="material-symbols-outlined text-[#0e0e0e]" style={{ fontVariationSettings: "'FILL' 1" }}>
                      {style.icon}
                    </span>
                  </div>
                  <div className="flex-1">
                    <div className="mb-1 flex items-start justify-between gap-4">
                      <span className={`font-label text-[10px] uppercase tracking-widest ${style.chip}`}>{item.tone}</span>
                      <span className="font-label text-[10px] text-night-text-muted">
                        {Math.max(1, Math.round((Date.now() - item.timestamp) / 60000))} MIN AGO
                      </span>
                    </div>
                    <h3 className="font-headline text-xl font-bold text-white">{item.title}</h3>
                    <p className="mt-1 text-sm text-night-text-muted">{item.body}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-12 text-center">
          <button
            onClick={clearNotifications}
            className="rounded-full border border-white/5 bg-night-surface-highest px-8 py-4 font-label text-xs uppercase tracking-widest text-night-text-muted"
          >
            Clear All Notifications
          </button>
        </div>
      </main>
    </div>
  );

  const ProfileView = () => (
    <div className="min-h-screen bg-night-bg text-white pb-32">
      <Header />
      <main className="mx-auto max-w-md px-6 pb-32 pt-24">
        <section className="mb-8 rounded-[2.2rem] bg-night-surface-low p-8 shadow-[8px_8px_0_0_#131313]">
          <div className="mb-6 flex items-center gap-4">
            <DriverImageBubble borderClass="border-secondary" size="h-20 w-20" src={driverImage} />
            <div>
              <p className="font-label text-[10px] uppercase tracking-widest text-[#0ebdfc]">Driver Profile</p>
              <h2 className="font-headline text-4xl font-bold text-white">{user?.name}</h2>
              <p className="text-sm text-night-text-muted">
                {user?.vehicleNo} • {user?.vehicleType}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-night-surface-high p-4 text-center">
              <p className="font-headline text-3xl font-black text-[#9B5DE5]">{myRideOffers.length}</p>
              <p className="font-label text-[10px] uppercase tracking-widest text-night-text-muted">Routes</p>
            </div>
            <div className="rounded-2xl bg-night-surface-high p-4 text-center">
              <p className="font-headline text-3xl font-black text-[#0ebdfc]">{completedTrips.length}</p>
              <p className="font-label text-[10px] uppercase tracking-widest text-night-text-muted">Completed</p>
            </div>
            <div className="rounded-2xl bg-night-surface-high p-4 text-center">
              <p className="font-headline text-3xl font-black text-[#F15BB5]">{totalFilledSeats}</p>
              <p className="font-label text-[10px] uppercase tracking-widest text-night-text-muted">Seats Sold</p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <button
            onClick={() => setView('editProfile')}
            className="flex w-full items-center justify-center gap-3 rounded-full bg-[#F15BB5] py-4 font-headline text-lg font-bold text-[#2a0920] shadow-[0_6px_0_0_#8f2f6b] active:translate-y-1 active:shadow-none"
          >
            <span className="material-symbols-outlined">edit_square</span>
            EDIT DETAILS
          </button>

          <div className="rounded-[2rem] bg-night-surface-low p-6">
            <h3 className="mb-4 font-headline text-2xl font-bold text-white">Command Summary</h3>
            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between border-b border-white/5 pb-3">
                <span className="text-night-text-muted">Mobile</span>
                <span className="font-bold text-white">+91 {user?.mobile}</span>
              </div>
              <div className="flex items-center justify-between border-b border-white/5 pb-3">
                <span className="text-night-text-muted">Average Rating</span>
                <span className="font-bold text-white">{averageRatingLabel}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-night-text-muted">Current Fleet Seat Count</span>
                <span className="font-bold text-white">{user?.vehicleType ? VEHICLES.find((vehicle) => vehicle.type === user.vehicleType)?.seats || 0 : 0}</span>
              </div>
            </div>
          </div>

          <div className="rounded-[2rem] bg-night-surface-low p-6">
            <h3 className="mb-4 font-headline text-2xl font-bold text-white">Quick Links</h3>
            <div className="space-y-3">
              <button
                onClick={() => setView('trips')}
                className="flex w-full items-center justify-between rounded-2xl bg-night-surface-high p-4 text-left"
              >
                <div>
                  <p className="font-bold text-white">My published routes</p>
                  <p className="text-xs text-night-text-muted">Open your departures and manage seats.</p>
                </div>
                <span className="material-symbols-outlined text-white/40">chevron_right</span>
              </button>
              <button
                onClick={() => setView('alerts')}
                className="flex w-full items-center justify-between rounded-2xl bg-night-surface-high p-4 text-left"
              >
                <div>
                  <p className="font-bold text-white">Driver alerts</p>
                  <p className="text-xs text-night-text-muted">See live booking and route changes.</p>
                </div>
                <span className="material-symbols-outlined text-white/40">chevron_right</span>
              </button>
            </div>
          </div>

          <button
            onClick={logout}
            className="flex w-full items-center justify-center gap-3 rounded-full bg-[#9B5DE5] py-5 font-headline text-xl font-bold text-white shadow-[0_6px_0_0_#56003b] active:translate-y-1 active:shadow-none"
          >
            <span className="material-symbols-outlined">logout</span>
            SIGN OUT
          </button>
        </section>
      </main>
    </div>
  );

  const EditProfileView = () => (
    <div className="min-h-screen bg-night-bg pb-32 text-white">
      <header className="fixed top-0 z-50 w-full bg-night-bg px-6 py-4">
        <div className="mx-auto flex max-w-md items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setView('profile')}
              className="material-symbols-outlined text-white transition-transform active:scale-95"
              aria-label="Back to driver profile"
            >
              arrow_back_ios
            </button>
            <h1 className="font-headline text-2xl font-black uppercase tracking-tighter text-[#9B5DE5]">EDIT PROFILE</h1>
          </div>
          <DriverImageBubble borderClass="border-secondary" src={editVehicleImage || driverImage} />
        </div>
      </header>

      <main className="mx-auto max-w-md px-6 pb-32 pt-24">
        <section className="mb-8 rounded-[2.2rem] bg-night-surface-low p-8 shadow-[8px_8px_0_0_#131313]">
          <div className="mb-8 flex flex-col items-center text-center">
            <div className="mb-4 h-36 w-36 overflow-hidden rounded-[2rem] border-4 border-[#0ebdfc] bg-night-surface-high shadow-[0_0_28px_rgba(14,189,252,0.25)]">
              {editVehicleImage || driverImage ? (
                <img alt={editName || user?.name || 'Vehicle'} className="h-full w-full object-cover" src={editVehicleImage || driverImage} />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <span className="material-symbols-outlined text-6xl text-white/40">directions_car</span>
                </div>
              )}
            </div>

            <label className="cursor-pointer rounded-full bg-[#0ebdfc] px-5 py-3 font-headline text-sm font-bold uppercase tracking-widest text-[#062533] shadow-[0_6px_0_0_#00394e] transition-all active:translate-y-[2px] active:shadow-[0_3px_0_0_#00394e]">
              Upload Vehicle Pic
              <input aria-label="Upload vehicle photo" className="hidden" type="file" accept="image/*" onChange={loadVehicleImage} />
            </label>
            <p className="mt-3 text-xs uppercase tracking-[0.2em] text-night-text-muted">This photo appears on your driver profile and route cards.</p>
          </div>

          <div className="space-y-5">
            <div>
              <label className="mb-2 block font-label text-[10px] uppercase tracking-[0.28em] text-[#0ebdfc]">Driver Name</label>
              <input
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                placeholder="Enter driver name"
                className="w-full rounded-full border border-white/6 bg-night-surface-high px-5 py-4 text-base text-white outline-none transition-colors placeholder:text-night-text-muted focus:border-[#9B5DE5]"
              />
            </div>

            <div>
              <label className="mb-2 block font-label text-[10px] uppercase tracking-[0.28em] text-[#0ebdfc]">Mobile Number</label>
              <input
                value={editMobile}
                onChange={(event) => setEditMobile(event.target.value)}
                placeholder="Enter driver mobile number"
                inputMode="numeric"
                className="w-full rounded-full border border-white/6 bg-night-surface-high px-5 py-4 text-base text-white outline-none transition-colors placeholder:text-night-text-muted focus:border-[#9B5DE5]"
              />
            </div>

            <div>
              <label className="mb-2 block font-label text-[10px] uppercase tracking-[0.28em] text-[#0ebdfc]">Vehicle Plate</label>
              <input
                value={editVehicleNo}
                onChange={(event) => setEditVehicleNo(event.target.value)}
                placeholder="Enter vehicle plate"
                className="w-full rounded-full border border-white/6 bg-night-surface-high px-5 py-4 text-base uppercase text-white outline-none transition-colors placeholder:text-night-text-muted focus:border-[#9B5DE5]"
              />
            </div>

            <div>
              <label className="mb-2 block font-label text-[10px] uppercase tracking-[0.28em] text-[#0ebdfc]">Vehicle Type</label>
              <div className="rounded-full border border-white/6 bg-night-surface-high px-5 py-1">
                <select
                  value={editVehicleType}
                  onChange={(event) => setEditVehicleType(event.target.value)}
                  className="w-full bg-transparent py-3 text-base text-white outline-none"
                >
                  {VEHICLES.map((vehicle) => (
                    <option key={vehicle.type} value={vehicle.type} className="text-black">
                      {vehicle.type}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </section>

        <div className="space-y-4">
          <button
            onClick={saveDriverProfile}
            className="flex w-full items-center justify-center gap-3 rounded-full bg-[#F15BB5] py-5 font-headline text-xl font-bold text-[#2a0920] shadow-[0_6px_0_0_#8f2f6b] active:translate-y-1 active:shadow-none"
          >
            <span className="material-symbols-outlined">save</span>
            SAVE DETAILS
          </button>
          <button
            onClick={() => setView('profile')}
            className="flex w-full items-center justify-center gap-3 rounded-full border border-white/8 bg-night-surface-high py-4 font-headline text-base font-bold text-white transition-transform active:scale-95"
          >
            <span className="material-symbols-outlined">close</span>
            CANCEL
          </button>
        </div>
      </main>
    </div>
  );

  const BottomNav = () => {
    const items = [
      { id: 'home', label: 'Home', icon: 'directions_car' },
      { id: 'trips', label: 'Trips', icon: 'map' },
      { id: 'alerts', label: 'Alerts', icon: 'notifications' },
      { id: 'profile', label: 'Profile', icon: 'person' },
    ] as const;

    return (
      <nav className="fixed bottom-0 left-0 z-50 h-24 w-full rounded-t-[3rem] bg-[#131313] px-4 pb-4 shadow-[0_-4px_0_0_#1f2020]">
        <div className="mx-auto flex h-full max-w-md items-center justify-around">
          {items.map((item) => {
            const isActive = view === item.id || (view === 'editProfile' && item.id === 'profile');
            return (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                className={`flex flex-col items-center justify-center rounded-full px-4 py-2 transition-all duration-150 active:scale-90 ${
                  isActive ? 'bg-[#9B5DE5] text-white shadow-[0_6px_0_0_#6f3bc0]' : 'text-white/40 hover:bg-[#1f2020]'
                }`}
              >
                <span className="material-symbols-outlined" style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}>
                  {item.icon}
                </span>
                <span className="mt-1 font-label text-[10px] font-bold uppercase tracking-widest">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  };

  return (
    <>
      {view === 'home' && <DashboardView />}
      {view === 'trips' && <TripsView />}
      {view === 'alerts' && <AlertsView />}
      {view === 'profile' && <ProfileView />}
      {view === 'editProfile' && <EditProfileView />}
      <BottomNav />

      {view === 'home' && showMobileFilters && (
        <div className="fixed inset-0 z-[75] lg:hidden">
          <button
            className="absolute inset-0 bg-black/65 backdrop-blur-[2px]"
            onClick={() => setShowMobileFilters(false)}
            aria-label="Close filter drawer"
          />
          <div className="absolute left-0 top-0 h-full w-[88%] max-w-[340px] animate-[slideInLeft_220ms_ease-out] overflow-y-auto pt-20">
            <RouteFiltersPanel mobile />
          </div>
        </div>
      )}

      {showPublishModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-[2rem] border border-white/10 bg-night-surface-low shadow-2xl">
            <div className="bg-[#131313] p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-label text-[10px] uppercase tracking-widest text-[#0ebdfc]">New Marketplace Route</p>
                  <h3 className="font-headline text-3xl font-bold text-white">Publish Departure</h3>
                </div>
                <button onClick={() => setShowPublishModal(false)} className="material-symbols-outlined text-white/60">
                  close
                </button>
              </div>
            </div>

            <div className="space-y-5 p-6">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                <label className="rounded-2xl bg-night-surface-high p-4">
                  <span className="mb-2 block font-label text-[10px] uppercase tracking-widest text-night-text-muted">From</span>
                  <select
                    value={publishDraft.from}
                    onChange={(event) => {
                      const from = event.target.value;
                      setPublishDraft((current) => ({
                        ...current,
                        from,
                        to: current.to === from ? CITIES.find((city) => city !== from) || current.to : current.to,
                      }));
                    }}
                    className="w-full bg-transparent font-headline text-xl font-bold text-white outline-none"
                  >
                    {CITIES.map((city) => (
                      <option key={city} value={city} className="text-black">
                        {city}
                      </option>
                    ))}
                  </select>
                </label>

                <span className="material-symbols-outlined text-[#0ebdfc]">arrow_forward</span>

                <label className="rounded-2xl bg-night-surface-high p-4">
                  <span className="mb-2 block font-label text-[10px] uppercase tracking-widest text-night-text-muted">To</span>
                  <select
                    value={publishDraft.to}
                    onChange={(event) => setPublishDraft((current) => ({ ...current, to: event.target.value }))}
                    className="w-full bg-transparent font-headline text-xl font-bold text-white outline-none"
                  >
                    {CITIES.filter((city) => city !== publishDraft.from).map((city) => (
                      <option key={city} value={city} className="text-black">
                        {city}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-[1.2fr_1fr] gap-4">
                <label className="rounded-2xl bg-night-surface-high p-4">
                  <span className="mb-2 block font-label text-[10px] uppercase tracking-widest text-night-text-muted">Departure Date</span>
                  <input
                    type="date"
                    value={publishDraft.date}
                    onChange={(event) => setPublishDraft((current) => ({ ...current, date: event.target.value }))}
                    className="w-full bg-transparent font-headline text-xl font-bold text-white outline-none"
                  />
                </label>

                <label className="rounded-2xl bg-night-surface-high p-4">
                  <span className="mb-2 block font-label text-[10px] uppercase tracking-widest text-night-text-muted">Time</span>
                  <select
                    value={publishDraft.time}
                    onChange={(event) => setPublishDraft((current) => ({ ...current, time: event.target.value }))}
                    className="w-full bg-transparent font-headline text-xl font-bold text-white outline-none"
                  >
                    {timeOptions.map((option) => (
                      <option key={option} value={option} className="text-black">
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="rounded-2xl bg-night-surface-high p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <p className="font-label text-[10px] uppercase tracking-widest text-[#0ebdfc]">Vehicle on this route</p>
                    <h4 className="font-headline text-2xl font-bold text-white">{user?.vehicleType}</h4>
                  </div>
                  <span className="rounded-full bg-[#9B5DE5] px-3 py-1 font-label text-[10px] uppercase tracking-widest text-white">
                    {VEHICLES.find((vehicle) => vehicle.type === user?.vehicleType)?.seats || 0} seats
                  </span>
                </div>
                <p className="text-sm text-night-text-muted">
                  This route will go live instantly in the passenger marketplace with exact-seat booking enabled.
                </p>
              </div>

              <button
                onClick={handlePublish}
                className="w-full rounded-full bg-[#F15BB5] py-4 font-headline text-lg font-bold text-[#2a0920] shadow-[0_8px_0_0_#8f2f6b] active:translate-y-1 active:shadow-[0_4px_0_0_#8f2f6b]"
              >
                Publish Route
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};


