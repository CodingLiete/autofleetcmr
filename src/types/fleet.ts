export type VehicleCategory = 'TOURISM' | 'SUV' | 'PICKUP' | 'CAR';

export type DriverType = 'TITULAR' | 'BACKUP_SURPLUS';

export type DriverStatus = 'ACTIVE' | 'ON_TRIP' | 'SICK_LEAVE' | 'OFF_DUTY';

export type LicenseCategory = 'B' | 'C' | 'D';

export type TravelZone = 'CITY' | 'OUT_OF_TOWN';

export type PickupMode = 'AGENCY' | 'CLIENT_ADDRESS';

export type BookingStatus = 'CONFIRMED' | 'DRIVER_EN_ROUTE' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export type CautionStatus = 'BLOCKED' | 'REFUNDED' | 'PARTIAL_RETENTION';

export type PaymentChannel = 'CB' | 'ORANGE_MONEY' | 'MTN_MOMO' | 'B2B_PO';

export type PaymentTransactionType =
  | 'LOCATION'
  | 'ACOMPTE'
  | 'CAUTION'
  | 'PENALITE_RETARD'
  | 'REMBOURSEMENT';

export type ExpenseType =
  | 'LAVAGE'
  | 'VIDANGE'
  | 'ASSURANCE'
  | 'CARBURANT'
  | 'PNEUS'
  | 'REPARATION';

export type AppViewRole = 'FRONT_OFFICE' | 'CLIENT_SPACE' | 'DRIVER_PWA' | 'ERP_ADMIN';

export interface DriverPenalty {
  id: string;
  dateIso: string;
  reason: string;
  penaltyFcfa: number;
  unreportedAbsence: boolean;
  scoreImpact: number;
}

export interface Driver {
  id: string;
  fullName: string;
  phone: string;
  driverType: DriverType;
  licenseCategory: LicenseCategory;
  offRoadCertified: boolean;
  status: DriverStatus;
  rating: number;
  tripsCompleted: number;
  assignedVehicleId?: string;
  experienceYears: number;
  avatarInitials: string;
  photoUrl?: string;
  penalties?: DriverPenalty[];
  unavailabilityReason?: string;
  replacedByBackupDriverId?: string;
  replacedByBackupDriverName?: string;
  temporaryTitularForVehicleId?: string;
  temporaryTitularReplacingDriverId?: string;
  temporaryTitularReplacingDriverName?: string;
}

export interface Vehicle {
  id: string;
  registration: string;
  brand: string;
  model: string;
  year: number;
  category: VehicleCategory;
  seats: number;
  transmission: 'Automatique' | 'Manuelle 4x4' | 'Manuelle';
  fuel: 'Essence' | 'Diesel';
  primaryDriverId: string;
  backupDriverOverrideId?: string;
  gpsTrackerId: string;
  cityRateFcfa: number;
  outOfTownRateFcfa: number;
  cautionFcfa: number;
  allowWithoutDriver: boolean;
  requiresLicenseD: boolean;
  status: 'AVAILABLE' | 'ON_RENTAL' | 'MAINTENANCE' | 'BREAKDOWN';
  currentGps: {
    lat: number;
    lng: number;
    locationLabel: string;
    isOutsideCityGeofence: boolean;
    speedKmh: number;
  };
  historicalGrossRevenueFcfa: number;
  imageUrl?: string;
}

export interface ClientProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  accountType: 'INDIVIDUAL' | 'B2B_CORPORATE';
  companyName?: string;
  rccmNiu?: string;
  monthlyCreditLimitFcfa?: number;
  kycVerified: boolean;
  kycDocumentRef: string;
  internalTrustScore: number; // /5 evaluated by drivers
  incidentCount: number;
  internalDriverNotes: string[];
}

export interface BeneficiaryInfo {
  fullName: string;
  cniNumber: string;
  phone: string;
  relationshipOrNotes?: string;
  verificationCode?: string;
}

export interface Booking {
  id: string;
  reference: string;
  clientId: string;
  isForThirdParty?: boolean;
  beneficiary?: BeneficiaryInfo;
  beneficiaryVerificationCode?: string;
  vehicleId: string;
  originalVehicleId?: string;
  driverId: string;
  originalTitularDriverId?: string;
  withDriver: boolean;
  startDateIso: string;
  endDateIso: string;
  bufferEndIso: string; // +1h30 buffer time
  durationDays: number;
  travelZone: TravelZone;
  destinationCity: string;
  estimatedDistanceKm: number;
  pickupMode: PickupMode;
  pickupAddress: string;
  pickupDistanceKm: number;
  startQrPinCode: string; // 4-digit PIN
  departureCertifiedAt?: string;
  driverEnRouteAt?: string;
  driverApproachProgressPct: number; // 0 to 100 for Live Map
  baseRentalFcfa: number;
  outOfTownSurchargeFcfa: number;
  driverMissionFeeFcfa: number;
  pickupApproachFeeFcfa: number;
  totalPriceFcfa: number;
  paidAmountFcfa: number;
  cautionFcfa: number;
  cautionStatus: CautionStatus;
  cautionRetentionReason?: string;
  cautionRetainedFcfa?: number;
  overtimeMinutes: number;
  overtimeFeeFcfa: number;
  overtimePaymentLinkSent?: boolean;
  overtimePaid?: boolean;
  paymentChannel: PaymentChannel;
  status: BookingStatus;
  packName?: string;
  purchaseOrderRef?: string;
  clientToDriverRating?: number;
  clientToDriverComment?: string;
  driverToClientRating?: number;
  driverToClientComment?: string;
  swapAnnexRef?: string;
  cancellationReason?: string;
  cancelledAtIso?: string;
  nonRefundableOrderRetained?: boolean;
  orderRefundedFcfa?: number;
  rescheduledStartDateIso?: string;
  rescheduledEndDateIso?: string;
  simulatedRemainingHoursOverride?: number;
  clientAlertsLog?: ClientRentalNotification[];
  createdAtIso: string;
  checkInCondition: string;
  checkOutCondition?: string;
}

export interface ClientRentalNotification {
  id: string;
  timestampIso: string;
  type: 'VEHICLE_NOT_DELIVERED' | 'END_COUNTDOWN_12H_INTERVAL_3H' | 'ALLOCATION_CONFIRMED';
  intervalSlot?: 'T-12h' | 'T-9h' | 'T-6h' | 'T-3h' | 'T-0h';
  remainingTimeLabel: string;
  title: string;
  message: string;
}

export interface IncidentSwapRecord {
  id: string;
  timestampIso: string;
  bookingId: string;
  bookingReference: string;
  swapType: 'SICK_DRIVER_REPLACEMENT' | 'VEHICLE_BREAKDOWN_SWAP';
  previousEntityLabel: string;
  newEntityLabel: string;
  reason: string;
  digitalAnnexCode: string;
}

export interface PaymentTransaction {
  id: string;
  bookingId: string;
  bookingReference: string;
  timestampIso: string;
  channel: PaymentChannel;
  type: PaymentTransactionType;
  amountFcfa: number;
  webhookStatus: 'CONFIRMED_WEBHOOK' | 'PENDING_PUSH' | 'REFUNDED';
  referenceCode: string;
}

export interface VehicleExpense {
  id: string;
  vehicleId: string;
  driverId?: string;
  dateIso: string;
  type: ExpenseType;
  amountFcfa: number;
  description: string;
  receiptRef: string;
}

export interface GeofenceAlert {
  id: string;
  timestampIso: string;
  vehicleId: string;
  bookingId: string;
  bookingReference: string;
  driverName: string;
  clientName: string;
  authorizedZone: TravelZone;
  detectedLocation: string;
  speedKmh: number;
  resolved: boolean;
}

export interface EventPack {
  id: string;
  title: string;
  subtitle: string;
  category: VehicleCategory;
  recommendedVehicleId: string;
  durationDays: number;
  travelZone: TravelZone;
  destinationCity: string;
  pickupMode: PickupMode;
  defaultPickupAddress: string;
  fixedPackPriceFcfa: number;
  features: string[];
}

export interface ChatMessage {
  id: string;
  sender: 'USER' | 'AI_BOT' | 'HUMAN_AGENT';
  senderName: string;
  text: string;
  timestamp: string;
  attachmentLabel?: string;
}
