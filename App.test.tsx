import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';

const accountsKey = 'ladakh-connect:v2:accounts';
const rideOffersKey = 'ladakh-connect:v2:ride-offers';
const tripsKey = 'ladakh-connect:v2:trips';
const tomorrowIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];

describe('Ladakh Connect', () => {
  beforeEach(() => {
    cleanup();
    window.localStorage.clear();
    window.confirm = vi.fn(() => true);
    window.alert = vi.fn();
  });

  it('opens passenger registration from the home screen and creates a passenger account', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /register as passenger/i }));

    expect(screen.getByText(/create your rider profile/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/enter your full name/i), { target: { value: 'Mir Passenger' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your email/i), { target: { value: 'mir@example.com' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your mobile number/i), { target: { value: '9876543210' } });
    fireEvent.change(screen.getByPlaceholderText(/create a password/i), { target: { value: 'mountain123' } });
    fireEvent.change(screen.getByPlaceholderText(/confirm your password/i), { target: { value: 'mountain123' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /complete registration/i }));

    expect(screen.getByText(/where to/i)).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem(accountsKey) || '[]')).toHaveLength(1);
  });

  it('toggles the passenger home background theme without opening the profile page', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /register as passenger/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter your full name/i), { target: { value: 'Theme Passenger' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your email/i), { target: { value: 'theme@example.com' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your mobile number/i), { target: { value: '9876543211' } });
    fireEvent.change(screen.getByPlaceholderText(/create a password/i), { target: { value: 'mountain123' } });
    fireEvent.change(screen.getByPlaceholderText(/confirm your password/i), { target: { value: 'mountain123' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /complete registration/i }));

    const toggle = screen.getByRole('button', { name: /toggle background theme/i });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(toggle);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /toggle background theme/i })).toHaveAttribute('aria-pressed', 'true');
    });
    expect(screen.getByText(/where to/i)).toBeInTheDocument();
    expect(screen.queryByText(/travel dna/i)).not.toBeInTheDocument();
  });

  it('lets a passenger search rides, choose a seat, and secure a booking', async () => {
    window.localStorage.setItem(
      rideOffersKey,
      JSON.stringify([
        {
          id: 222,
          driverName: 'Live Driver',
          driverId: '9000000003',
          vehicleNo: 'JK01LIVE',
          vehicleType: 'Innova Crysta',
          from: 'Leh',
          to: 'Nubra',
          date: tomorrowIso,
          time: '06:00 AM',
          totalSeats: 7,
          bookedSeats: [],
          blockedSeats: [],
          rating: 4.9,
        },
      ]),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /register as passenger/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter your full name/i), { target: { value: 'Mir Passenger' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your email/i), { target: { value: 'mir@example.com' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your mobile number/i), { target: { value: '9876543210' } });
    fireEvent.change(screen.getByPlaceholderText(/create a password/i), { target: { value: 'mountain123' } });
    fireEvent.change(screen.getByPlaceholderText(/confirm your password/i), { target: { value: 'mountain123' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /complete registration/i }));

    fireEvent.click(screen.getByRole('button', { name: /search rides/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /^book$/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: /b2/i }));
    fireEvent.click(screen.getByRole('button', { name: /confirm/i }));

    await waitFor(() => {
      expect(screen.getByText(/ride secured/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /back to home/i }));
    fireEvent.click(screen.getByRole('button', { name: /bookings/i }));

    expect(screen.getByText(/my bookings/i)).toBeInTheDocument();
  });

  it('shows the next live posted ride for a route even if the passenger searched the wrong date first', () => {
    window.localStorage.setItem(
      accountsKey,
      JSON.stringify([
        {
          role: 'passenger',
          name: 'Mir Passenger',
          mobile: '9876543210',
          email: 'mir@example.com',
          identifier: 'mir@example.com',
          password: 'mountain123',
        },
      ]),
    );

    window.localStorage.setItem(
      rideOffersKey,
      JSON.stringify([
        {
          id: 444,
          driverName: 'Future Driver',
          driverId: '9000000002',
          vehicleNo: 'JK01FUTR',
          vehicleType: 'Innova Crysta',
          from: 'Leh',
          to: 'Kargil',
          date: '2999-01-02',
          time: '06:00 AM',
          totalSeats: 7,
          bookedSeats: [],
          blockedSeats: [],
          rating: 4.9,
        },
      ]),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /already have an account\? login/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter your account identifier/i), { target: { value: 'mir@example.com' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your password/i), { target: { value: 'mountain123' } });
    fireEvent.click(screen.getAllByRole('button', { name: /login/i })[0]);

    fireEvent.change(screen.getByDisplayValue('Nubra'), { target: { value: 'Kargil' } });
    fireEvent.change(screen.getByDisplayValue(/\d{4}-\d{2}-\d{2}/), { target: { value: '2999-01-01' } });
    fireEvent.click(screen.getByRole('button', { name: /search rides/i }));

    expect(screen.getAllByText(/leh → kargil/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/2 jan 2999/i)).toBeInTheDocument();
  });

  it('shows a newly published leh to kargil ride to a passenger searching the same date', async () => {
    window.localStorage.setItem(
      accountsKey,
      JSON.stringify([
        {
          role: 'owner',
          name: 'Mir Driver',
          mobile: '9876501234',
          identifier: '9876501234',
          password: 'driver123',
          vehicleNo: 'JK10AB1234',
          vehicleType: 'Innova Crysta',
        },
        {
          role: 'passenger',
          name: 'Mir Passenger',
          mobile: '9876543210',
          email: 'mir@example.com',
          identifier: 'mir@example.com',
          password: 'mountain123',
        },
      ]),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /already have an account\? login/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter your account identifier/i), { target: { value: '9876501234' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your password/i), { target: { value: 'driver123' } });
    fireEvent.click(screen.getAllByRole('button', { name: /login/i })[0]);

    fireEvent.click(screen.getByRole('button', { name: /trips/i }));
    fireEvent.click(screen.getByRole('button', { name: /new ride/i }));
    fireEvent.change(screen.getByDisplayValue('Nubra'), { target: { value: 'Kargil' } });
    fireEvent.change(screen.getByDisplayValue(/\d{4}-\d{2}-\d{2}/), { target: { value: '2026-04-06' } });
    fireEvent.click(screen.getByRole('button', { name: /publish route/i }));

    fireEvent.click(screen.getByRole('button', { name: /profile/i }));
    fireEvent.click(screen.getByRole('button', { name: /sign out/i }));

    fireEvent.click(screen.getByRole('button', { name: /already have an account\? login/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter your account identifier/i), { target: { value: 'mir@example.com' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your password/i), { target: { value: 'mountain123' } });
    fireEvent.click(screen.getAllByRole('button', { name: /login/i })[0]);

    fireEvent.change(screen.getByDisplayValue('Nubra'), { target: { value: 'Kargil' } });
    fireEvent.change(screen.getByDisplayValue(/\d{4}-\d{2}-\d{2}/), { target: { value: '2026-04-06' } });
    fireEvent.click(screen.getByRole('button', { name: /search rides/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/leh/i).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/kargil/i).length).toBeGreaterThan(0);
    });
  });

  it('updates passenger search results when a new ride is posted in another open session', async () => {
    window.localStorage.setItem(
      accountsKey,
      JSON.stringify([
        {
          role: 'passenger',
          name: 'Mir Passenger',
          mobile: '9876543210',
          email: 'mir@example.com',
          identifier: 'mir@example.com',
          password: 'mountain123',
        },
      ]),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /already have an account\? login/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter your account identifier/i), { target: { value: 'mir@example.com' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your password/i), { target: { value: 'mountain123' } });
    fireEvent.click(screen.getAllByRole('button', { name: /login/i })[0]);

    const postedOffers = [
      {
        id: 606,
        driverName: 'Mir Driver',
        driverId: '9876501234',
        vehicleNo: 'JK10AB1234',
        vehicleType: 'Innova Crysta',
        from: 'Leh',
        to: 'Kargil',
        date: '2026-04-06',
        time: '06:00 AM',
        totalSeats: 7,
        bookedSeats: [],
        blockedSeats: [],
        rating: 5,
      },
    ];

    act(() => {
      window.localStorage.setItem(rideOffersKey, JSON.stringify(postedOffers));
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: rideOffersKey,
          newValue: JSON.stringify(postedOffers),
          storageArea: window.localStorage,
        }),
      );
    });

    fireEvent.change(screen.getByDisplayValue('Nubra'), { target: { value: 'Kargil' } });
    fireEvent.change(screen.getByDisplayValue(/\d{4}-\d{2}-\d{2}/), { target: { value: '2026-04-06' } });
    fireEvent.click(screen.getByRole('button', { name: /search rides/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/leh/i).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/kargil/i).length).toBeGreaterThan(0);
    });
  });

  it('opens passenger edit profile instead of notifications and saves updated details', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /register as passenger/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter your full name/i), { target: { value: 'Mir Passenger' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your email/i), { target: { value: 'mir@example.com' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your mobile number/i), { target: { value: '9876543210' } });
    fireEvent.change(screen.getByPlaceholderText(/create a password/i), { target: { value: 'mountain123' } });
    fireEvent.change(screen.getByPlaceholderText(/confirm your password/i), { target: { value: 'mountain123' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /complete registration/i }));

    fireEvent.click(screen.getByRole('button', { name: /profile/i }));
    fireEvent.click(screen.getByRole('button', { name: /edit profile/i }));

    expect(screen.getByText(/edit profile/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/enter your full name/i), { target: { value: 'Mir Updated' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your mobile number/i), { target: { value: '9876549999' } });
    fireEvent.click(screen.getByRole('button', { name: /save details/i }));

    await waitFor(() => {
      expect(screen.getByText(/mir updated/i)).toBeInTheDocument();
    });
  });

  it('supports driver registration and login for a saved passenger account', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /register as driver/i }));

    expect(screen.getByText(/create your driver console/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/enter driver name/i), { target: { value: 'Stanzin Driver' } });
    fireEvent.change(screen.getByPlaceholderText(/enter driver mobile number/i), { target: { value: '9876501234' } });
    fireEvent.change(screen.getByPlaceholderText(/enter license number/i), { target: { value: 'JKDL12345' } });
    fireEvent.change(screen.getByPlaceholderText(/example: innova crysta/i), { target: { value: 'Innova Crysta' } });
    fireEvent.change(screen.getByPlaceholderText(/enter vehicle plate/i), { target: { value: 'JK10AB1234' } });
    fireEvent.change(screen.getByPlaceholderText(/create a password/i), { target: { value: 'driver123' } });
    fireEvent.change(screen.getByPlaceholderText(/confirm your password/i), { target: { value: 'driver123' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /register as driver/i }));

    expect(screen.getByText(/available rides/i)).toBeInTheDocument();
    expect(screen.getByText(/only active upcoming rides/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /trips/i }));

    expect(screen.getAllByText(/command center/i)[0]).toBeInTheDocument();
    expect(screen.getByText(/my trips/i)).toBeInTheDocument();

    cleanup();
    window.localStorage.clear();
    window.localStorage.setItem(
      accountsKey,
      JSON.stringify([
        {
          role: 'passenger',
          name: 'Mir Passenger',
          mobile: '9876543210',
          email: 'mir@example.com',
          identifier: 'mir@example.com',
          password: 'mountain123',
        },
      ]),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /already have an account\? login/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter your account identifier/i), { target: { value: 'mir@example.com' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your password/i), { target: { value: 'mountain123' } });
    fireEvent.click(screen.getAllByRole('button', { name: /login/i })[0]);

    expect(screen.getByText(/where to/i)).toBeInTheDocument();
  });

  it('does not show past rides in the driver available rides board', () => {
    window.localStorage.setItem(
      accountsKey,
      JSON.stringify([
        {
          role: 'owner',
          name: 'Mir Driver',
          mobile: '9876501234',
          identifier: '9876501234',
          password: 'driver123',
          vehicleNo: 'JK10AB1234',
          vehicleType: 'Innova Crysta',
        },
      ]),
    );

    window.localStorage.setItem(
      rideOffersKey,
      JSON.stringify([
        {
          id: 1,
          driverName: 'Past Driver',
          driverId: '9000000001',
          vehicleNo: 'JK01PAST',
          vehicleType: 'Toyota Innova',
          from: 'Kargil',
          to: 'Srinagar',
          date: '2000-01-01',
          time: '06:00 AM',
          totalSeats: 6,
          bookedSeats: [1],
          blockedSeats: [],
          rating: 4.7,
        },
        {
          id: 2,
          driverName: 'Future Driver',
          driverId: '9000000002',
          vehicleNo: 'JK01FUTR',
          vehicleType: 'Innova Crysta',
          from: 'Leh',
          to: 'Pangong',
          date: '2999-01-01',
          time: '06:00 AM',
          totalSeats: 6,
          bookedSeats: [],
          blockedSeats: [],
          rating: 4.9,
        },
      ]),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /already have an account\? login/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter your account identifier/i), { target: { value: '9876501234' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your password/i), { target: { value: 'driver123' } });
    fireEvent.click(screen.getAllByRole('button', { name: /login/i })[0]);

    expect(screen.getByText(/available rides/i)).toBeInTheDocument();
    expect(screen.getAllByText(/leh → pangong/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/kargil/i)).not.toBeInTheDocument();
  });

  it('lets a driver delete an incorrectly posted ride and cancels linked bookings', async () => {
    window.localStorage.setItem(
      accountsKey,
      JSON.stringify([
        {
          role: 'owner',
          name: 'Mir Driver',
          mobile: '9876501234',
          identifier: '9876501234',
          password: 'driver123',
          vehicleNo: 'JK10AB1234',
          vehicleType: 'Innova Crysta',
        },
      ]),
    );

    window.localStorage.setItem(
      rideOffersKey,
      JSON.stringify([
        {
          id: 77,
          driverName: 'Mir Driver',
          driverId: '9876501234',
          vehicleNo: 'JK10AB1234',
          vehicleType: 'Innova Crysta',
          from: 'Leh',
          to: 'Kargil',
          date: '2999-01-01',
          time: '06:00 AM',
          totalSeats: 6,
          bookedSeats: [1],
          blockedSeats: [],
          rating: 4.9,
        },
      ]),
    );

    window.localStorage.setItem(
      tripsKey,
      JSON.stringify([
        {
          id: 901,
          from: 'Leh',
          to: 'Kargil',
          date: '2999-01-01',
          status: 'BOOKED',
          passengerId: 'Mir Passenger',
          driverName: 'Mir Driver',
          vehicleNo: 'JK10AB1234',
          vehicleType: 'Innova Crysta',
          seats: [1],
          messages: [],
          offerId: 77,
          createdAt: Date.now(),
        },
      ]),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /already have an account\? login/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter your account identifier/i), { target: { value: '9876501234' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your password/i), { target: { value: 'driver123' } });
    fireEvent.click(screen.getAllByRole('button', { name: /login/i })[0]);

    fireEvent.click(screen.getByRole('button', { name: /trips/i }));
    fireEvent.click(screen.getByRole('button', { name: /delete ride/i }));

    await waitFor(() => {
      expect(JSON.parse(window.localStorage.getItem(rideOffersKey) || '[]')).toHaveLength(0);
    });

    await waitFor(() => {
      expect(JSON.parse(window.localStorage.getItem(tripsKey) || '[]')[0].status).toBe('CANCELLED');
    });
  });

  it('asks for passenger feedback on completed rides and updates driver rating', async () => {
    window.localStorage.setItem(
      accountsKey,
      JSON.stringify([
        {
          role: 'passenger',
          name: 'Mir Passenger',
          mobile: '9876543210',
          email: 'mir@example.com',
          identifier: 'mir@example.com',
          password: 'mountain123',
        },
      ]),
    );

    window.localStorage.setItem(
      rideOffersKey,
      JSON.stringify([
        {
          id: 55,
          driverName: 'Rated Driver',
          driverId: '9000000008',
          vehicleNo: 'JK01RATE',
          vehicleType: 'Innova Crysta',
          from: 'Leh',
          to: 'Kargil',
          date: '2999-01-01',
          time: '06:00 AM',
          totalSeats: 6,
          bookedSeats: [1],
          blockedSeats: [],
          rating: 4.2,
        },
      ]),
    );

    window.localStorage.setItem(
      tripsKey,
      JSON.stringify([
        {
          id: 333,
          from: 'Leh',
          to: 'Kargil',
          date: '2999-01-01',
          status: 'COMPLETED',
          passengerId: 'Mir Passenger',
          driverName: 'Rated Driver',
          vehicleNo: 'JK01RATE',
          vehicleType: 'Innova Crysta',
          seats: [1],
          messages: [],
          offerId: 55,
          createdAt: Date.now(),
        },
      ]),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /already have an account\? login/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter your account identifier/i), { target: { value: 'mir@example.com' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your password/i), { target: { value: 'mountain123' } });
    fireEvent.click(screen.getAllByRole('button', { name: /login/i })[0]);

    fireEvent.click(screen.getByRole('button', { name: /bookings/i }));
    fireEvent.click(screen.getByRole('button', { name: /past trips/i }));
    fireEvent.click(screen.getByRole('button', { name: /rate 5 stars for leh to kargil/i }));

    await waitFor(() => {
      expect(JSON.parse(window.localStorage.getItem(tripsKey) || '[]')[0].userRating).toBe(5);
    });

    await waitFor(() => {
      expect(JSON.parse(window.localStorage.getItem(rideOffersKey) || '[]')[0].rating).toBe(5);
    });
  });

  it('lets a passenger cancel a booking before the ride is completed and reopens the seat', async () => {
    window.localStorage.setItem(
      accountsKey,
      JSON.stringify([
        {
          role: 'passenger',
          name: 'Mir Passenger',
          mobile: '9876543210',
          email: 'mir@example.com',
          identifier: 'mir@example.com',
          password: 'mountain123',
        },
      ]),
    );

    window.localStorage.setItem(
      rideOffersKey,
      JSON.stringify([
        {
          id: 501,
          driverName: 'Open Driver',
          driverId: '9000001234',
          vehicleNo: 'JK01OPEN',
          vehicleType: 'Innova Crysta',
          from: 'Leh',
          to: 'Kargil',
          date: '2999-01-01',
          time: '06:00 AM',
          totalSeats: 7,
          bookedSeats: [2],
          blockedSeats: [],
          rating: 4.8,
        },
      ]),
    );

    window.localStorage.setItem(
      tripsKey,
      JSON.stringify([
        {
          id: 601,
          from: 'Leh',
          to: 'Kargil',
          date: '2999-01-01',
          status: 'BOOKED',
          passengerId: 'Mir Passenger',
          driverName: 'Open Driver',
          vehicleNo: 'JK01OPEN',
          vehicleType: 'Innova Crysta',
          seats: [2],
          messages: [],
          offerId: 501,
          createdAt: Date.now(),
        },
      ]),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /already have an account\? login/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter your account identifier/i), { target: { value: 'mir@example.com' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your password/i), { target: { value: 'mountain123' } });
    fireEvent.click(screen.getAllByRole('button', { name: /login/i })[0]);

    fireEvent.click(screen.getByRole('button', { name: /bookings/i }));
    fireEvent.click(screen.getByRole('button', { name: /cancel booking/i }));

    await waitFor(() => {
      expect(JSON.parse(window.localStorage.getItem(tripsKey) || '[]')[0].status).toBe('CANCELLED');
    });

    await waitFor(() => {
      expect(JSON.parse(window.localStorage.getItem(rideOffersKey) || '[]')[0].bookedSeats).toEqual([]);
    });
  });

  it('completes a driver ride, removes it from the marketplace, and closes all linked bookings', async () => {
    window.localStorage.setItem(
      accountsKey,
      JSON.stringify([
        {
          role: 'owner',
          name: 'Mir Driver',
          mobile: '9876501234',
          identifier: '9876501234',
          password: 'driver123',
          vehicleNo: 'JK10AB1234',
          vehicleType: 'Innova Crysta',
        },
      ]),
    );

    window.localStorage.setItem(
      rideOffersKey,
      JSON.stringify([
        {
          id: 701,
          driverName: 'Mir Driver',
          driverId: '9876501234',
          vehicleNo: 'JK10AB1234',
          vehicleType: 'Innova Crysta',
          from: 'Leh',
          to: 'Srinagar',
          date: '2999-01-01',
          time: '06:00 AM',
          totalSeats: 7,
          bookedSeats: [1, 2],
          blockedSeats: [],
          rating: 4.9,
        },
      ]),
    );

    window.localStorage.setItem(
      tripsKey,
      JSON.stringify([
        {
          id: 801,
          from: 'Leh',
          to: 'Srinagar',
          date: '2999-01-01',
          status: 'ARRIVED',
          passengerId: 'Passenger One',
          driverName: 'Mir Driver',
          vehicleNo: 'JK10AB1234',
          vehicleType: 'Innova Crysta',
          seats: [1],
          messages: [],
          offerId: 701,
          createdAt: Date.now(),
        },
        {
          id: 802,
          from: 'Leh',
          to: 'Srinagar',
          date: '2999-01-01',
          status: 'ARRIVED',
          passengerId: 'Passenger Two',
          driverName: 'Mir Driver',
          vehicleNo: 'JK10AB1234',
          vehicleType: 'Innova Crysta',
          seats: [2],
          messages: [],
          offerId: 701,
          createdAt: Date.now() + 1,
        },
      ]),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /already have an account\? login/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter your account identifier/i), { target: { value: '9876501234' } });
    fireEvent.change(screen.getByPlaceholderText(/enter your password/i), { target: { value: 'driver123' } });
    fireEvent.click(screen.getAllByRole('button', { name: /login/i })[0]);

    fireEvent.click(screen.getByRole('button', { name: /trips/i }));
    fireEvent.click(screen.getByRole('button', { name: /complete trip/i }));

    await waitFor(() => {
      expect(JSON.parse(window.localStorage.getItem(rideOffersKey) || '[]')).toHaveLength(0);
    });

    await waitFor(() => {
      expect(JSON.parse(window.localStorage.getItem(tripsKey) || '[]').every((trip: { status: string }) => trip.status === 'COMPLETED')).toBe(true);
    });
  });

  it('auto-cancels stale rides 24 hours after departure and removes them from the marketplace', async () => {
    window.localStorage.setItem(
      rideOffersKey,
      JSON.stringify([
        {
          id: 901,
          driverName: 'Stale Driver',
          driverId: '9000099999',
          vehicleNo: 'JK01STAL',
          vehicleType: 'Innova Crysta',
          from: 'Leh',
          to: 'Kargil',
          date: '2000-01-01',
          time: '06:00 AM',
          totalSeats: 7,
          bookedSeats: [1],
          blockedSeats: [],
          rating: 4.6,
        },
      ]),
    );

    window.localStorage.setItem(
      tripsKey,
      JSON.stringify([
        {
          id: 902,
          from: 'Leh',
          to: 'Kargil',
          date: '2000-01-01',
          status: 'BOOKED',
          passengerId: 'Late Passenger',
          driverName: 'Stale Driver',
          vehicleNo: 'JK01STAL',
          vehicleType: 'Innova Crysta',
          seats: [1],
          messages: [],
          offerId: 901,
          createdAt: Date.now(),
        },
      ]),
    );

    render(<App />);

    await waitFor(() => {
      expect(JSON.parse(window.localStorage.getItem(rideOffersKey) || '[]')).toHaveLength(0);
    });

    await waitFor(() => {
      expect(JSON.parse(window.localStorage.getItem(tripsKey) || '[]')[0].status).toBe('CANCELLED');
    });
  });
});
