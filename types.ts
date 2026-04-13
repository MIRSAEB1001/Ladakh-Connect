export type UserRole = 'passenger' | 'owner';

export type TripStatus = 'BOOKED' | 'EN_ROUTE' | 'ARRIVED' | 'COMPLETED' | 'CANCELLED';
export type NotificationTone = 'info' | 'success' | 'warning' | 'promo' | 'primary';

export interface User {
  uid?: string;
  name: string;
  mobile: string;
  role: UserRole;
  email?: string;
  license?: string;
  avatar?: string;
  vehicleNo?: string;
  vehicleType?: string;
  vehicleImage?: string;
  authSource?: 'local' | 'firebase';
}

export interface VehicleDef {
  type: string;
  seats: number;
  layout: number[];
  image: string;
}

export interface SearchParams {
  from: string;
  to: string;
  date: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  timestamp: number;
}

export interface RideOffer {
  id: number;
  driverName: string;
  driverId: string;
  driverImage?: string;
  vehicleNo: string;
  vehicleType: string;
  from: string;
  to: string;
  date: string;
  time: string;
  totalSeats: number;
  bookedSeats: number[];
  blockedSeats: number[];
  rating: number;
}

export interface Trip {
  id: number;
  from: string;
  to: string;
  date: string;
  status: TripStatus;
  passengerId: string;
  passengerMobile?: string;
  driverName: string;
  driverId?: string;
  driverImage?: string;
  vehicleNo: string;
  vehicleType: string;
  seats: number[];
  messages: ChatMessage[];
  offerId?: number;
  userRating?: number;
  createdAt: number;
}

export interface RouteDef {
  id: number;
  from: string;
  to: string;
  dist: string;
}

export interface AppNotification {
  id: string;
  audience: 'all' | UserRole;
  userMobile?: string;
  title: string;
  body: string;
  tone: NotificationTone;
  timestamp: number;
  tripId?: number;
  offerId?: number;
}
