import React, { ChangeEvent, ReactNode, useState } from 'react';
import { VEHICLES } from '../../constants';
import { useApp } from '../../context/AppContext';
import { BrandLockup } from '../common/Brand';
import type { UserRole } from '../../types';

type AuthScreen = 'home' | 'passenger' | 'driver' | 'login';
type Feedback = { tone: 'error' | 'info'; message: string } | null;

const emptyPassenger = { name: '', email: '', mobile: '', password: '', confirmPassword: '', avatar: '', acceptedTerms: false };
const emptyDriver = {
  name: '',
  mobile: '',
  license: '',
  vehicleModel: '',
  vehicleNo: '',
  password: '',
  confirmPassword: '',
  vehicleImage: '',
  acceptedTerms: false,
};
const emptyLogin = { identifier: '', password: '' };

const normalizeVehicleType = (value: string) => {
  const lowered = value.toLowerCase();
  return (
    VEHICLES.find((vehicle) => lowered.includes(vehicle.type.toLowerCase()))?.type ||
    VEHICLES.find((vehicle) => lowered.includes('crysta') && vehicle.type === 'Innova Crysta')?.type ||
    VEHICLES.find((vehicle) => lowered.includes('innova') && vehicle.type === 'Toyota Innova')?.type ||
    VEHICLES.find((vehicle) => lowered.includes('traveler') && vehicle.type === 'Tempo Traveler')?.type ||
    'Toyota Innova'
  );
};

const fileToDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Unable to read image.'));
    reader.readAsDataURL(file);
  });

const FeedbackBanner = ({ feedback }: { feedback: Feedback }) =>
  feedback ? (
    <div
      className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${
        feedback.tone === 'error'
          ? 'border-[#f15bb5]/50 bg-[#2a1016] text-[#ffd3ec]'
          : 'border-[#00bbf9]/50 bg-[#0d2230] text-[#d5f5ff]'
      }`}
    >
      <span className="material-symbols-outlined">{feedback.tone === 'error' ? 'error' : 'info'}</span>
      <span>{feedback.message}</span>
    </div>
  ) : null;

const Field = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <label className="block">
    <span className="mb-2 block text-[11px] font-bold uppercase tracking-[0.28em] text-[#00bbf9]">{label}</span>
    {children}
  </label>
);

const Shell = ({
  title,
  eyebrow,
  subtitle,
  feedback,
  onBack,
  children,
}: {
  title: string;
  eyebrow: string;
  subtitle: string;
  feedback: Feedback;
  onBack: () => void;
  children: ReactNode;
}) => (
  <div className="min-h-screen bg-[#0a0a0a] px-6 pb-12 pt-8 text-white">
    <div className="mx-auto max-w-md">
      <div className="flex items-center justify-between">
        <button className="flex h-12 w-12 items-center justify-center rounded-full bg-[#171717] text-[#9b5de5]" type="button" onClick={onBack}>
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <BrandLockup centered showCaption size="sm" />
        <div className="h-12 w-12" />
      </div>
      <div className="mt-10">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#00bbf9]">{eyebrow}</p>
        <h1 className="mt-3 font-headline text-4xl font-bold leading-tight">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-white/70">{subtitle}</p>
      </div>
      <div className="mt-6">
        <FeedbackBanner feedback={feedback} />
      </div>
      <div className="mt-6 space-y-5">{children}</div>
    </div>
  </div>
);

const UploadButton = ({
  id,
  title,
  subtitle,
  image,
  icon,
  accent,
  onChange,
}: {
  id: string;
  title: string;
  subtitle: string;
  image?: string;
  icon: string;
  accent: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}) => (
  <>
    <input accept="image/*" className="hidden" id={id} type="file" onChange={onChange} />
    <button className="relative w-full overflow-hidden rounded-[2rem] border border-white/10 p-6 text-left shadow-[0_10px_0_0_#121212]" type="button" onClick={() => document.getElementById(id)?.click()}>
      {image ? (
        <>
          <img alt={title} className="absolute inset-0 h-full w-full object-cover opacity-55" src={image} />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/55 to-transparent" />
        </>
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(155,93,229,.35),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(0,187,249,.25),transparent_35%),linear-gradient(180deg,#1c1c1c_0%,#121212_100%)]" />
      )}
      <div className="relative z-10 flex items-center gap-4">
        <div className={`flex h-16 w-16 items-center justify-center rounded-2xl ${accent}`}>
          <span className="material-symbols-outlined text-3xl text-black" style={{ fontVariationSettings: "'FILL' 1" }}>
            {icon}
          </span>
        </div>
        <div>
          <p className="font-headline text-lg font-bold">{title}</p>
          <p className="mt-1 text-sm text-white/70">{subtitle}</p>
        </div>
      </div>
    </button>
  </>
);

const LandingHeroIllustration = () => (
  <svg aria-hidden="true" className="landing-hero-snow-art" viewBox="0 0 360 210" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="snow-peak-main" x1="180" x2="180" y1="12" y2="170" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#1b1522" />
        <stop offset="1" stopColor="#09090c" />
      </linearGradient>
      <linearGradient id="snow-peak-shadow" x1="180" x2="180" y1="36" y2="182" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#24173b" />
        <stop offset="1" stopColor="#09090c" />
      </linearGradient>
      <linearGradient id="snow-cap" x1="180" x2="180" y1="20" y2="92" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#f7fbff" />
        <stop offset=".58" stopColor="#b8f5ff" />
        <stop offset="1" stopColor="#43e9e1" />
      </linearGradient>
      <filter id="snow-glow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="0" stdDeviation="14" floodColor="#6e2bc6" floodOpacity=".5" />
      </filter>
    </defs>

    <rect x="0" y="0" width="360" height="210" rx="24" fill="transparent" />
    <path
      d="M16 162 80 92l22 28 28-40 34 46 58-68 74 88 48-54v84H16Z"
      fill="url(#snow-peak-shadow)"
      filter="url(#snow-glow)"
      opacity=".92"
    />
    <path d="M16 162 80 92l22 28 28-40 34 46 58-68 74 88 48-54v84H16Z" fill="url(#snow-peak-main)" />
    <path d="m66 107 18-24 18 24Zm62 7 14-18 14 18Zm100-26 26-34 28 34Z" fill="url(#snow-cap)" />
    <path d="m59 113 23-30 22 30Zm66 7 16-21 16 21Zm98-25 31-41 34 41Z" fill="#ffffff" opacity=".72" />
    <path
      d="M34 184c30-5 57-7 85-7 37 0 76 4 108 4 44 0 79-6 109-10"
      fill="none"
      stroke="#1cd98f"
      strokeDasharray="7 7"
      strokeLinecap="round"
      strokeWidth="2.5"
    />
    <g className="landing-hero-vehicle">
      <circle cx="258" cy="177" r="12" fill="#0f1113" stroke="#1cd98f" strokeWidth="2.5" />
      <path d="M252 178h12l2-5h-16Zm2 2a2 2 0 1 0 0 .01Zm8 0a2 2 0 1 0 0 .01Z" fill="#1cd98f" />
    </g>
  </svg>
);

const LandingBrand = () => (
  <BrandLockup showCaption size="md" />
);

const landingPlaceSpotlights = [
  {
    name: 'Pangong Lake',
    category: 'Lakes',
    image: '/places/pangong-lake.jpg',
    blurb: 'Lakefront day booking board for rides and scenic drop plans.',
  },
  {
    name: 'Zanskar',
    category: 'Valleys',
    image: '/places/zanskar.jpg',
    blurb: 'High-altitude departures and stay-linked route planning.',
  },
  {
    name: 'Shanti Stupa',
    category: 'Landmarks',
    image: '/places/shanti-stupa.jpg',
    blurb: 'Short city hops and viewpoint access around Leh.',
  },
  {
    name: 'Nubra Valley',
    category: 'Valleys',
    image: '/places/nubra-valley.jpg',
    blurb: 'Desert valley route booking with cleaner seat previews.',
  },
];

const landingPlaceFilters = ['All Places', 'Lakes', 'Valleys', 'Landmarks'] as const;

const landingPopularRoutes = [
  {
    route: 'Leh → Nubra',
    label: 'Trending Route',
    badge: '4 Seats',
    note: '4 seats left in shared SUV',
    accent: '#fee440',
  },
  {
    route: 'Leh → Kargil',
    label: 'Mountain Link',
    badge: '6 Seats',
    note: 'Morning departure in Innova Crysta',
    accent: '#9b5de5',
  },
  {
    route: 'Kargil → Srinagar',
    label: 'Valley Run',
    badge: '5 Seats',
    note: 'Scenic corridor with shared bookings',
    accent: '#0ebdfc',
  },
];

export const LoginScreen: React.FC = () => {
  const { login, registerDriver, registerPassenger } = useApp();
  const [screen, setScreen] = useState<AuthScreen>('home');
  const [loginRole, setLoginRole] = useState<UserRole>('passenger');
  const [placeFilter, setPlaceFilter] = useState<(typeof landingPlaceFilters)[number]>('All Places');
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [passenger, setPassenger] = useState(emptyPassenger);
  const [driver, setDriver] = useState(emptyDriver);
  const [credentials, setCredentials] = useState(emptyLogin);
  const [submitting, setSubmitting] = useState(false);

  const openScreen = (next: AuthScreen, nextFeedback: Feedback = null) => {
    setScreen(next);
    setFeedback(nextFeedback);
  };

  const loadImage = async (event: ChangeEvent<HTMLInputElement>, setter: (value: string) => void) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFeedback({ tone: 'error', message: 'Please choose an image file.' });
      event.target.value = '';
      return;
    }
    try {
      setter(await fileToDataUrl(file));
      setFeedback(null);
    } catch {
      setFeedback({ tone: 'error', message: 'That image could not be loaded. Please try another one.' });
    }
    event.target.value = '';
  };

  const handleRegisterPassenger = async () => {
    const name = passenger.name.trim();
    const email = passenger.email.trim().toLowerCase();
    const mobile = passenger.mobile.trim();
    if (!name || !email || mobile.length < 10) {
      setFeedback({ tone: 'error', message: 'Enter your name, email, and a valid mobile number.' });
      return;
    }
    if (passenger.password.length < 6) {
      setFeedback({ tone: 'error', message: 'Create a password with at least 6 characters.' });
      return;
    }
    if (passenger.password !== passenger.confirmPassword) {
      setFeedback({ tone: 'error', message: 'Passenger passwords do not match.' });
      return;
    }
    if (!passenger.acceptedTerms) {
      setFeedback({ tone: 'error', message: 'Please accept the passenger safety terms.' });
      return;
    }
    setSubmitting(true);
    const result = await registerPassenger({
      name,
      email,
      mobile,
      password: passenger.password,
      avatar: passenger.avatar || undefined,
    });
    setSubmitting(false);
    if (!result.ok) {
      setFeedback({ tone: 'error', message: result.error || 'Passenger registration failed.' });
      return;
    }
    setFeedback(null);
  };

  const handleRegisterDriver = async () => {
    const name = driver.name.trim();
    const mobile = driver.mobile.trim();
    const license = driver.license.trim().toUpperCase();
    const vehicleNo = driver.vehicleNo.trim().toUpperCase();
    if (!name || mobile.length < 10 || !license || !driver.vehicleModel.trim() || !vehicleNo) {
      setFeedback({ tone: 'error', message: 'Complete the full driver profile before continuing.' });
      return;
    }
    if (driver.password.length < 6) {
      setFeedback({ tone: 'error', message: 'Create a driver password with at least 6 characters.' });
      return;
    }
    if (driver.password !== driver.confirmPassword) {
      setFeedback({ tone: 'error', message: 'Driver passwords do not match.' });
      return;
    }
    if (!driver.acceptedTerms) {
      setFeedback({ tone: 'error', message: 'Please accept the driver safety and route terms.' });
      return;
    }
    setSubmitting(true);
    const result = await registerDriver({
      name,
      mobile,
      license,
      vehicleNo,
      vehicleType: normalizeVehicleType(driver.vehicleModel),
      password: driver.password,
      vehicleImage: driver.vehicleImage || undefined,
    });
    setSubmitting(false);
    if (!result.ok) {
      setFeedback({ tone: 'error', message: result.error || 'Driver registration failed.' });
      return;
    }
    setFeedback(null);
  };

  const doLogin = async () => {
    if (!credentials.identifier.trim() || !credentials.password) {
      setFeedback({
        tone: 'error',
        message: loginRole === 'passenger' ? 'Enter your passenger email and password.' : 'Enter your driver mobile number and password.',
      });
      return;
    }
    setSubmitting(true);
    const result = await login({
      role: loginRole,
      identifier: credentials.identifier,
      password: credentials.password,
    });
    setSubmitting(false);
    if (!result.ok) {
      setFeedback({ tone: 'error', message: result.error || 'Login failed.' });
      return;
    }
    setFeedback(null);
  };

  const visibleLandingPlaces =
    placeFilter === 'All Places'
      ? landingPlaceSpotlights
      : landingPlaceSpotlights.filter((place) => place.category === placeFilter);

  if (screen === 'home') {
    return (
      <div className="min-h-screen bg-[#0a0a0a] px-6 pb-12 pt-10 text-white">
        <div className="mx-auto max-w-md">
          <div className="flex items-start justify-between gap-4">
            <LandingBrand />
            <button
              className="flex h-11 shrink-0 items-center gap-2 rounded-full border border-white/10 bg-[#151515] px-3 text-[11px] font-bold uppercase tracking-[0.18em] text-white shadow-[0_6px_0_0_#101010] transition-all active:translate-y-[2px] active:shadow-[0_3px_0_0_#101010]"
              type="button"
              onClick={() => openScreen('login', { tone: 'info', message: 'Login to open the marketplace, bookings, and profile.' })}
            >
              <span className="material-symbols-outlined text-[18px] text-[#00bbf9]">login</span>
              Login
            </button>
          </div>

          <div className="landing-hero-card relative mt-8 overflow-hidden rounded-[2.65rem]">
            <div className="landing-hero-veil" />
            <div className="landing-hero-gridlines" />
            <div className="landing-hero-beam landing-hero-beam-a" />
            <div className="landing-hero-beam landing-hero-beam-b" />
            <div className="landing-hero-orb landing-hero-orb-a" />
            <div className="landing-hero-orb landing-hero-orb-b" />
            <div className="landing-hero-outline" />
            <div className="relative z-10 px-7 pb-8 pt-7">
              <div className="landing-hero-chip">Marketplace</div>
              <div className="mt-5">
                <LandingHeroIllustration />
              </div>
              <div className="mt-6">
                <h1 className="landing-hero-title landing-hero-title-case">Ladakh Connect</h1>
                <div className="landing-hero-tagline">
                  Experience the Journey
                </div>
                <p className="landing-hero-description">
                  <span className="landing-hero-description-emphasis block">Discover rides, choose your seat, and move through Ladakh</span>
                  <span className="landing-hero-description-soft block">with a cleaner passenger-and-driver marketplace.</span>
                </p>
                <div className="landing-hero-divider" />
              </div>
            </div>
          </div>

          <div className="mt-8 space-y-6">
            <button className="flex w-full items-center justify-between rounded-[2rem] bg-[#9b5de5] px-8 py-5 font-headline text-2xl font-bold shadow-[0_10px_0_0_#6f3bc0] transition-all active:translate-y-[3px] active:shadow-[0_4px_0_0_#6f3bc0]" type="button" onClick={() => openScreen('passenger')}>
              <span>Register as Passenger</span>
              <span className="material-symbols-outlined text-4xl">arrow_forward</span>
            </button>
            <button className="flex w-full items-center justify-between rounded-[2rem] bg-[#00bbf9] px-8 py-5 font-headline text-2xl font-bold text-black shadow-[0_10px_0_0_#0089bb] transition-all active:translate-y-[3px] active:shadow-[0_4px_0_0_#0089bb]" type="button" onClick={() => openScreen('driver')}>
              <span>Register as Driver</span>
              <span className="material-symbols-outlined text-4xl">arrow_forward</span>
            </button>
          </div>

          <div className="mt-10 flex flex-col items-center gap-3 text-center">
            <button
              className="inline-flex items-center justify-center rounded-full border border-[#35db7b]/35 bg-[#1f9b51] px-6 py-3 font-headline text-lg font-bold text-white shadow-[0_8px_0_0_#0e5a2d] transition-all active:translate-y-[3px] active:shadow-[0_4px_0_0_#0e5a2d]"
              type="button"
              onClick={() => openScreen('login')}
            >
              Already have an account? Login
            </button>
          </div>

          <div className="mt-8">
            <FeedbackBanner feedback={feedback} />
          </div>

          <div className="mt-12">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-headline text-[2rem] font-bold tracking-[-0.04em] text-white">Popular Routes</h2>
              <button
                className="text-sm font-bold uppercase tracking-[0.18em] text-[#b984ff] transition hover:text-white"
                type="button"
                onClick={() => openScreen('login', { tone: 'info', message: 'Login to browse and book live routes.' })}
              >
                See All
              </button>
            </div>

            <div className="mt-6 space-y-5">
              {landingPopularRoutes.map((route) => (
                <button
                  key={route.route}
                  type="button"
                  onClick={() => openScreen('login', { tone: 'info', message: `Login to book ${route.route}.` })}
                  className="landing-route-card w-full text-left"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-black uppercase tracking-[0.16em] text-[#f15bb5]">{route.label}</p>
                      <h3 className="mt-4 font-headline text-[2.05rem] font-bold leading-none tracking-[-0.05em] text-white">{route.route}</h3>
                    </div>
                    <div
                      className="landing-route-badge"
                      style={{
                        backgroundColor: route.accent,
                        boxShadow:
                          route.accent === '#fee440'
                            ? '0 9px 0 rgba(92, 80, 10, 0.98)'
                            : route.accent === '#0ebdfc'
                              ? '0 9px 0 rgba(7, 88, 115, 0.98)'
                              : '0 9px 0 rgba(79, 29, 149, 0.98)',
                      }}
                    >
                      {route.badge}
                    </div>
                  </div>

                  <div className="mt-9 flex items-center gap-4">
                    <div className="flex -space-x-3">
                      <div className="landing-route-avatar bg-[#f7f3ff] text-[#171717]">
                        <span className="material-symbols-outlined text-[18px]">directions_car</span>
                      </div>
                      <div className="landing-route-avatar bg-[#ffb27d] text-[#171717]">
                        <span className="material-symbols-outlined text-[18px]">person</span>
                      </div>
                    </div>
                    <p className="text-[13px] font-medium uppercase tracking-[0.08em] text-white/62">{route.note}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-12">
            <div className="rounded-[1.8rem] border border-[#4f1d95] bg-[#121216] p-5 shadow-[0_8px_0_0_#27104f]">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#57c7ff]">Select a Place</p>
                  <p className="mt-2 text-sm text-white/65">Filter destination previews before destination booking opens.</p>
                </div>
                <div className="shrink-0 rounded-full border border-[#f2bfd7] bg-[#f2bfd7] px-3 py-2 text-[10px] font-bold uppercase tracking-[0.22em] text-[#5f2343]">
                  Coming Soon
                </div>
              </div>

              <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
                {landingPlaceFilters.map((filter) => {
                  const active = filter === placeFilter;

                  return (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setPlaceFilter(filter)}
                      className={`shrink-0 rounded-full px-4 py-3 text-[11px] font-bold uppercase tracking-[0.2em] transition-all ${
                        active
                          ? 'bg-[#9B5DE5] text-white shadow-[0_6px_0_0_#6f3bc0]'
                          : 'border border-[#4f1d95] bg-[#181424] text-white/75'
                      }`}
                    >
                      {filter}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 space-y-5">
              {visibleLandingPlaces.map((place) => (
                <div
                  key={place.name}
                  className="relative overflow-hidden rounded-[2rem] border border-[#4f1d95] bg-[#161616] shadow-[0_10px_0_0_#27104f]"
                  style={{
                    backgroundImage: `url('${place.image}')`,
                    backgroundPosition: 'center',
                    backgroundSize: 'cover',
                  }}
                >
                  <div className="bg-black/45 px-5 pb-5 pt-28">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#f2bfd7]">{place.category}</p>
                        <h3 className="font-headline text-[2rem] font-bold leading-none text-white">{place.name}</h3>
                        <p className="mt-3 max-w-[240px] text-sm leading-6 text-white/85">{place.blurb}</p>
                      </div>
                      <div className="shrink-0 rounded-full border border-[#f2bfd7] bg-[#f2bfd7] px-3 py-2 text-[10px] font-bold uppercase tracking-[0.22em] text-[#5f2343]">
                        Coming Soon
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'passenger') {
    return (
      <Shell title="Create your rider profile" eyebrow="Passenger Registration" subtitle="Build a passenger account, upload your photo, and move straight into the ride marketplace once you register." feedback={feedback} onBack={() => openScreen('home')}>
        <UploadButton id="passenger-photo-input" title={passenger.avatar ? 'Passenger photo added' : 'Upload passenger photo'} subtitle={passenger.avatar ? 'Your profile image is ready for bookings and tickets.' : 'Tap to choose a profile image from your device.'} image={passenger.avatar || undefined} icon="photo_camera" accent="bg-[#9b5de5]" onChange={(event) => void loadImage(event, (value) => setPassenger((current) => ({ ...current, avatar: value })))} />
        <Field label="Full Name">
          <input className="h-16 w-full rounded-full border border-white/5 bg-[#151515] px-6 text-white outline-none focus:border-[#9b5de5]" placeholder="Enter your full name" type="text" value={passenger.name} onChange={(event) => setPassenger((current) => ({ ...current, name: event.target.value }))} />
        </Field>
        <Field label="Email">
          <input className="h-16 w-full rounded-full border border-white/5 bg-[#151515] px-6 text-white outline-none focus:border-[#00bbf9]" placeholder="Enter your email" type="email" value={passenger.email} onChange={(event) => setPassenger((current) => ({ ...current, email: event.target.value }))} />
        </Field>
        <Field label="Mobile Number">
          <input className="h-16 w-full rounded-full border border-white/5 bg-[#151515] px-6 text-white outline-none focus:border-[#00bbf9]" placeholder="Enter your mobile number" type="tel" value={passenger.mobile} onChange={(event) => setPassenger((current) => ({ ...current, mobile: event.target.value.replace(/\D/g, '').slice(0, 10) }))} />
        </Field>
        <Field label="Password">
          <input className="h-16 w-full rounded-full border border-white/5 bg-[#151515] px-6 text-white outline-none focus:border-[#f15bb5]" placeholder="Create a password" type="password" value={passenger.password} onChange={(event) => setPassenger((current) => ({ ...current, password: event.target.value }))} />
        </Field>
        <Field label="Confirm Password">
          <input className="h-16 w-full rounded-full border border-white/5 bg-[#151515] px-6 text-white outline-none focus:border-[#f15bb5]" placeholder="Confirm your password" type="password" value={passenger.confirmPassword} onChange={(event) => setPassenger((current) => ({ ...current, confirmPassword: event.target.value }))} />
        </Field>
        <label className="flex items-start gap-4 rounded-[1.8rem] border border-white/8 bg-[#151515] p-5">
          <input checked={passenger.acceptedTerms} className="mt-1 h-5 w-5 rounded border-white/20 bg-[#0a0a0a]" type="checkbox" onChange={() => setPassenger((current) => ({ ...current, acceptedTerms: !current.acceptedTerms }))} />
          <span className="text-sm leading-6 text-white/75">I agree to the passenger safety rules, fixed-route booking terms, and marketplace travel guidelines.</span>
        </label>
        <button className="flex h-20 w-full items-center justify-center gap-3 rounded-full bg-[#9b5de5] font-headline text-xl font-bold shadow-[0_10px_0_0_#6f3bc0] transition-all active:translate-y-[3px] active:shadow-[0_4px_0_0_#6f3bc0]" type="button" onClick={() => void handleRegisterPassenger()} disabled={submitting}>
          {submitting ? 'Creating Profile...' : 'Complete Registration'}
          <span className="material-symbols-outlined">arrow_forward</span>
        </button>
      </Shell>
    );
  }

  if (screen === 'driver') {
    return (
      <Shell title="Create your driver console" eyebrow="Driver Registration" subtitle="Set up your driver profile, vehicle, and login credentials so you can publish rides and manage exact seats." feedback={feedback} onBack={() => openScreen('home')}>
        <UploadButton id="driver-photo-input" title={driver.vehicleImage ? 'Vehicle photo added' : 'Upload vehicle photo'} subtitle={driver.vehicleImage ? 'Your vehicle image is ready for the driver profile.' : 'Tap to choose a clear vehicle image from your device.'} image={driver.vehicleImage || undefined} icon="directions_car" accent="bg-[#00bbf9]" onChange={(event) => void loadImage(event, (value) => setDriver((current) => ({ ...current, vehicleImage: value })))} />
        <Field label="Driver Name">
          <input className="h-16 w-full rounded-full border border-white/5 bg-[#151515] px-6 text-white outline-none focus:border-[#9b5de5]" placeholder="Enter driver name" type="text" value={driver.name} onChange={(event) => setDriver((current) => ({ ...current, name: event.target.value }))} />
        </Field>
        <Field label="Mobile Number">
          <input className="h-16 w-full rounded-full border border-white/5 bg-[#151515] px-6 text-white outline-none focus:border-[#00bbf9]" placeholder="Enter driver mobile number" type="tel" value={driver.mobile} onChange={(event) => setDriver((current) => ({ ...current, mobile: event.target.value.replace(/\D/g, '').slice(0, 10) }))} />
        </Field>
        <Field label="License Number">
          <input className="h-16 w-full rounded-full border border-white/5 bg-[#151515] px-6 uppercase text-white outline-none focus:border-[#00bbf9]" placeholder="Enter license number" type="text" value={driver.license} onChange={(event) => setDriver((current) => ({ ...current, license: event.target.value.toUpperCase() }))} />
        </Field>
        <Field label="Vehicle Model">
          <input className="h-16 w-full rounded-full border border-white/5 bg-[#151515] px-6 text-white outline-none focus:border-[#f15bb5]" placeholder="Example: Innova Crysta" type="text" value={driver.vehicleModel} onChange={(event) => setDriver((current) => ({ ...current, vehicleModel: event.target.value }))} />
        </Field>
        <Field label="Vehicle Plate">
          <input className="h-16 w-full rounded-full border border-white/5 bg-[#151515] px-6 uppercase text-white outline-none focus:border-[#f15bb5]" placeholder="Enter vehicle plate" type="text" value={driver.vehicleNo} onChange={(event) => setDriver((current) => ({ ...current, vehicleNo: event.target.value.toUpperCase() }))} />
        </Field>
        <Field label="Password">
          <input className="h-16 w-full rounded-full border border-white/5 bg-[#151515] px-6 text-white outline-none focus:border-[#f15bb5]" placeholder="Create a password" type="password" value={driver.password} onChange={(event) => setDriver((current) => ({ ...current, password: event.target.value }))} />
        </Field>
        <Field label="Confirm Password">
          <input className="h-16 w-full rounded-full border border-white/5 bg-[#151515] px-6 text-white outline-none focus:border-[#f15bb5]" placeholder="Confirm your password" type="password" value={driver.confirmPassword} onChange={(event) => setDriver((current) => ({ ...current, confirmPassword: event.target.value }))} />
        </Field>
        <label className="flex items-start gap-4 rounded-[1.8rem] border border-white/8 bg-[#151515] p-5">
          <input checked={driver.acceptedTerms} className="mt-1 h-5 w-5 rounded border-white/20 bg-[#0a0a0a]" type="checkbox" onChange={() => setDriver((current) => ({ ...current, acceptedTerms: !current.acceptedTerms }))} />
          <span className="text-sm leading-6 text-white/75">I agree to route compliance, passenger safety standards, and the Ladakh marketplace terms for drivers.</span>
        </label>
        <button className="flex h-20 w-full items-center justify-center gap-3 rounded-full bg-[#00bbf9] font-headline text-xl font-bold text-black shadow-[0_10px_0_0_#0089bb] transition-all active:translate-y-[3px] active:shadow-[0_4px_0_0_#0089bb]" type="button" onClick={() => void handleRegisterDriver()} disabled={submitting}>
          {submitting ? 'Creating Console...' : 'Register as Driver'}
          <span className="material-symbols-outlined">arrow_forward</span>
        </button>
      </Shell>
    );
  }

  return (
    <Shell title="Open your marketplace" eyebrow="Login" subtitle={loginRole === 'passenger' ? 'Use your passenger email and password to continue into the marketplace.' : 'Use your driver mobile number and password to open the driver console.'} feedback={feedback} onBack={() => openScreen('home')}>
      <div className="rounded-[2rem] bg-[radial-gradient(circle_at_top_left,rgba(155,93,229,.35),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(0,187,249,.25),transparent_36%),linear-gradient(180deg,#191919_0%,#121212_100%)] p-8 shadow-[0_10px_0_0_#6f3bc0]">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#00bbf9]">Gateway</p>
            <h2 className="mt-2 font-headline text-3xl font-bold">{loginRole === 'passenger' ? 'Passenger Sign In' : 'Driver Sign In'}</h2>
          </div>
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#9b5de5] shadow-[0_6px_0_0_#6f3bc0]">
            <span className="material-symbols-outlined text-black" style={{ fontVariationSettings: "'FILL' 1" }}>lock_open</span>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 rounded-[1.8rem] border border-white/8 bg-[#151515] p-2">
        {([
          { value: 'passenger', label: 'Passenger' },
          { value: 'owner', label: 'Driver' },
        ] as const).map((item) => {
          const active = loginRole === item.value;
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => {
                setLoginRole(item.value);
                setFeedback(null);
              }}
              className={`rounded-[1.3rem] px-4 py-3 text-sm font-bold uppercase tracking-[0.22em] transition-all ${
                active ? 'bg-[#9b5de5] text-white shadow-[0_6px_0_0_#6f3bc0]' : 'text-white/55'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      <Field label={loginRole === 'passenger' ? 'Passenger Email' : 'Driver Mobile'}>
        <input className="h-16 w-full rounded-full border border-white/5 bg-[#151515] px-6 text-white outline-none focus:border-[#9b5de5]" placeholder="Enter your account identifier" type="text" value={credentials.identifier} onChange={(event) => setCredentials((current) => ({ ...current, identifier: event.target.value }))} />
      </Field>
      <Field label="Password">
        <input className="h-16 w-full rounded-full border border-white/5 bg-[#151515] px-6 text-white outline-none focus:border-[#f15bb5]" placeholder="Enter your password" type="password" value={credentials.password} onChange={(event) => setCredentials((current) => ({ ...current, password: event.target.value }))} />
      </Field>
      <button className="flex h-20 w-full items-center justify-center gap-3 rounded-full bg-[#f15bb5] font-headline text-xl font-bold text-[#42052b] shadow-[0_10px_0_0_#8f2f6b] transition-all active:translate-y-[3px] active:shadow-[0_4px_0_0_#8f2f6b]" type="button" onClick={() => void doLogin()} disabled={submitting}>
        {submitting ? 'Opening Account...' : 'Login'}
        <span className="material-symbols-outlined">arrow_forward</span>
      </button>
      <div className="grid grid-cols-2 gap-4">
        <button className="rounded-[1.8rem] border border-white/8 bg-[#151515] px-5 py-5 text-left" type="button" onClick={() => openScreen('passenger')}>
          <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#9b5de5]">New rider?</p>
          <p className="mt-2 font-headline text-xl font-bold">Passenger Registration</p>
        </button>
        <button className="rounded-[1.8rem] border border-white/8 bg-[#151515] px-5 py-5 text-left" type="button" onClick={() => openScreen('driver')}>
          <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#00bbf9]">New driver?</p>
          <p className="mt-2 font-headline text-xl font-bold">Driver Registration</p>
        </button>
      </div>
    </Shell>
  );
};
