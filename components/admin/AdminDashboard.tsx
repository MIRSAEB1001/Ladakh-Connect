import React, { useMemo } from 'react';
import { Compass, LogOut, MapPinned, Ticket } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BrandLockup } from '../common/Brand';

export const AdminDashboard: React.FC = () => {
  const { rideOffers, trips, logout } = useApp();

  const stats = useMemo(() => {
    const liveRides = rideOffers.length;
    const activeTrips = trips.filter((trip) => ['BOOKED', 'EN_ROUTE', 'ARRIVED'].includes(trip.status)).length;
    const completedTrips = trips.filter((trip) => trip.status === 'COMPLETED').length;
    return { liveRides, activeTrips, completedTrips };
  }, [rideOffers, trips]);

  const routeSummary = useMemo(() => {
    const routeMap = new Map<string, { key: string; from: string; to: string; liveRides: number; bookings: number }>();

    rideOffers.forEach((offer) => {
      const key = `${offer.from}-${offer.to}`;
      const current = routeMap.get(key) || { key, from: offer.from, to: offer.to, liveRides: 0, bookings: 0 };
      current.liveRides += 1;
      routeMap.set(key, current);
    });

    trips.forEach((trip) => {
      const key = `${trip.from}-${trip.to}`;
      const current = routeMap.get(key) || { key, from: trip.from, to: trip.to, liveRides: 0, bookings: 0 };
      current.bookings += 1;
      routeMap.set(key, current);
    });

    return Array.from(routeMap.values()).sort((left, right) => right.liveRides - left.liveRides || right.bookings - left.bookings);
  }, [rideOffers, trips]);

  const latestTrips = useMemo(() => trips.slice(0, 8), [trips]);

  return (
    <div className="min-h-screen bg-[#0a0a0a] px-4 py-5 text-white lg:px-8 lg:py-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="rounded-[2rem] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(155,93,229,.18),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(0,187,249,.12),transparent_35%),#151515] px-6 py-5 shadow-[0_10px_0_0_#6f3bc0] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#9B5DE5] flex items-center justify-center shadow-[0_6px_0_0_#6f3bc0]">
              <Compass size={22} className="text-black" />
            </div>
            <div>
              <BrandLockup showCaption={false} size="xs" />
              <h1 className="mt-1 font-headline text-2xl font-black">Marketplace Control</h1>
            </div>
          </div>

          <button
            onClick={logout}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#F15BB5] px-4 py-3 text-sm font-bold text-[#2a0920] shadow-[0_6px_0_0_#8f2f6b] transition active:translate-y-[2px] active:shadow-[0_3px_0_0_#8f2f6b]"
          >
            <LogOut size={16} />
            Sign out
          </button>
        </header>

        <section className="grid md:grid-cols-3 gap-4">
          <div className="rounded-[2rem] border border-white/10 bg-[#151515] p-5 shadow-[0_8px_0_0_#131313]">
            <p className="text-xs uppercase tracking-[0.25em] text-[#00BBF9]">Live departures</p>
            <p className="mt-3 font-headline text-4xl font-black text-[#9B5DE5]">{stats.liveRides}</p>
            <p className="mt-2 text-sm text-night-text-muted">Open rides visible on the passenger board</p>
          </div>
          <div className="rounded-[2rem] border border-white/10 bg-[#151515] p-5 shadow-[0_8px_0_0_#131313]">
            <p className="text-xs uppercase tracking-[0.25em] text-[#00BBF9]">Active bookings</p>
            <p className="mt-3 font-headline text-4xl font-black text-[#00BBF9]">{stats.activeTrips}</p>
            <p className="mt-2 text-sm text-night-text-muted">Pending, confirmed, or en route trip records</p>
          </div>
          <div className="rounded-[2rem] border border-white/10 bg-[#151515] p-5 shadow-[0_8px_0_0_#131313]">
            <p className="text-xs uppercase tracking-[0.25em] text-[#00BBF9]">Completed trips</p>
            <p className="mt-3 font-headline text-4xl font-black text-[#F15BB5]">{stats.completedTrips}</p>
            <p className="mt-2 text-sm text-night-text-muted">Finished ride manifests from the platform</p>
          </div>
        </section>

        <section className="grid lg:grid-cols-[1.1fr_0.9fr] gap-6">
          <div className="rounded-[2rem] border border-white/10 bg-[#151515] p-6 shadow-[0_8px_0_0_#131313]">
            <div className="flex items-center gap-3 mb-5">
              <MapPinned size={18} className="text-[#00BBF9]" />
              <div>
                <p className="text-xs uppercase tracking-[0.25em] text-[#00BBF9]">Route heatmap</p>
                <h2 className="mt-1 font-headline text-2xl font-black">Fixed-route activity</h2>
              </div>
            </div>
            <div className="space-y-3">
              {routeSummary.map((route) => (
                <div key={route.key} className="rounded-[1.5rem] border border-white/10 bg-[#1b1b1f] px-4 py-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-headline text-sm font-black">{route.from} to {route.to}</p>
                    <p className="text-xs text-night-text-muted mt-1">Marketplace route summary</p>
                  </div>
                  <div className="text-right text-sm">
                    <p className="font-bold text-[#9B5DE5]">{route.liveRides} live rides</p>
                    <p className="text-night-text-muted">{route.bookings} bookings</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-[#151515] p-6 shadow-[0_8px_0_0_#131313]">
            <div className="flex items-center gap-3 mb-5">
              <Ticket size={18} className="text-[#00BBF9]" />
              <div>
                <p className="text-xs uppercase tracking-[0.25em] text-[#00BBF9]">Latest trip records</p>
                <h2 className="mt-1 font-headline text-2xl font-black">Recent manifests</h2>
              </div>
            </div>
            <div className="space-y-3">
              {latestTrips.length === 0 ? (
                <div className="rounded-[1.5rem] border border-dashed border-white/10 px-4 py-6 text-sm text-night-text-muted">
                  No trips yet in the marketplace.
                </div>
              ) : (
                latestTrips.map((trip) => (
                  <div key={trip.id} className="rounded-[1.5rem] border border-white/10 bg-[#1b1b1f] px-4 py-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-headline font-black">{trip.from} to {trip.to}</p>
                      <span className="text-xs uppercase tracking-[0.2em] text-[#00BBF9]">{trip.status}</span>
                    </div>
                    <div className="mt-2 text-sm text-night-text-muted">
                      {trip.passengerId || 'Passenger'} • {trip.driverName}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

