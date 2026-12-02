import {
  Booking,
  Driver,
  ExpenseType,
  PickupMode,
  TravelZone,
  Vehicle,
  VehicleCategory,
  VehicleExpense,
} from '../types/fleet';

export const BUFFER_TIME_MINUTES = 90; // 1h30 mandatory buffer time
export const DRIVER_MISSION_DAILY_FEE_FCFA = 15000; // Frais de mission / hébergement chauffeur Hors-Ville
export const APPROACH_RATE_PER_KM_FCFA = 750; // Frais d'approche Pickup Client
export const OVERTIME_GRACE_MINUTES = 45; // 45 min gratuites de tolérance

export const DESTINATION_CITIES: Record<string, { distanceKm: number; wearMultiplier: number }> = {
  'Douala (Urbain)': { distanceKm: 25, wearMultiplier: 1.0 },
  'Yaoundé': { distanceKm: 245, wearMultiplier: 1.15 },
  'Kribi': { distanceKm: 170, wearMultiplier: 1.12 },
  'Bafoussam': { distanceKm: 265, wearMultiplier: 1.2 },
  'Limbe / Buea': { distanceKm: 75, wearMultiplier: 1.08 },
  'Garoua / Chantier Nord': { distanceKm: 620, wearMultiplier: 1.35 },
};

export const CATEGORY_LABELS: Record<VehicleCategory, { title: string; subtitle: string; badge: string }> = {
  TOURISM: {
    title: 'Voitures de Tourisme',
    subtitle: 'Citadines & Berlines (Yaris, Corolla, Classe C)',
    badge: 'Urbain & Bitume · Avec/Sans Chauffeur',
  },
  SUV: {
    title: 'SUV & Prestige',
    subtitle: 'RAV4, Prado, Lexus RX',
    badge: 'Voyages, VIP & Cortèges · Autorisé Hors-Ville',
  },
  PICKUP: {
    title: 'Pick-ups 4x4 Tout-Terrain',
    subtitle: 'Hilux Double Cabine, Ford Ranger, L200',
    badge: 'Chantiers & Mines · Chauffeur Certifié 4x4',
  },
  CAR: {
    title: 'Cars & Minibus',
    subtitle: 'Toyota Hiace 15 pl., Coaster 30 pl.',
    badge: 'Exclusivement Avec Chauffeur Permis D',
  },
};

export function formatFcfa(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR')} FCFA`;
}

/**
 * Calculates exact rental duration in days (minimum 1 day, rounded up by 24h tranches)
 * and computes the end timestamp including the mandatory 1h30 Buffer Time.
 */
export function calculateBookingTimeline(startIso: string, endIso: string): {
  durationHours: number;
  durationDays: number;
  bufferEndIso: string;
} {
  const startMs = new Date(startIso).getTime();
  const endMs = new Date(endIso).getTime();
  const diffMs = Math.max(3600 * 1000, endMs - startMs);
  const durationHours = Math.round((diffMs / (3600 * 1000)) * 10) / 10;
  const durationDays = Math.max(1, Math.ceil(durationHours / 24));
  const bufferEndMs = endMs + BUFFER_TIME_MINUTES * 60 * 1000;
  return {
    durationHours,
    durationDays,
    bufferEndIso: new Date(bufferEndMs).toISOString(),
  };
}

/**
 * Calculates complete pricing breakdown for a reservation (City vs Out-of-Town,
 * Agency vs Client Pickup, B2B discount, Driver mission allowance, and mandatory rules).
 */
export function calculateBookingPricing(params: {
  vehicle: Vehicle;
  durationDays: number;
  travelZone: TravelZone;
  destinationCity: string;
  pickupMode: PickupMode;
  pickupDistanceKm: number;
  withDriver: boolean;
  isB2B?: boolean;
}): {
  effectiveWithDriver: boolean;
  dailyRateAppliedFcfa: number;
  baseRentalFcfa: number;
  outOfTownSurchargeFcfa: number;
  driverMissionFeeFcfa: number;
  pickupApproachFeeFcfa: number;
  b2bDiscountFcfa: number;
  totalPriceFcfa: number;
  cautionFcfa: number;
} {
  const {
    vehicle,
    durationDays,
    travelZone,
    destinationCity,
    pickupMode,
    pickupDistanceKm,
    withDriver,
    isB2B = false,
  } = params;

  // Rule: CAR category is strictly with driver (Permis D)
  const effectiveWithDriver =
    vehicle.category === 'CAR' || !vehicle.allowWithoutDriver ? true : withDriver;

  const days = Math.max(1, durationDays);
  const baseCityTotal = vehicle.cityRateFcfa * days;

  let outOfTownSurchargeFcfa = 0;
  let driverMissionFeeFcfa = 0;

  if (travelZone === 'OUT_OF_TOWN') {
    const destInfo = DESTINATION_CITIES[destinationCity] || { distanceKm: 200, wearMultiplier: 1.15 };
    const dailyDelta = vehicle.outOfTownRateFcfa - vehicle.cityRateFcfa;
    const distanceWearExtra = Math.round(destInfo.distanceKm * 120);
    outOfTownSurchargeFcfa = dailyDelta * days + distanceWearExtra;

    if (effectiveWithDriver) {
      driverMissionFeeFcfa = DRIVER_MISSION_DAILY_FEE_FCFA * days;
    }
  }

  const pickupApproachFeeFcfa =
    pickupMode === 'AGENCY'
      ? 0
      : Math.max(2500, Math.round(pickupDistanceKm * APPROACH_RATE_PER_KM_FCFA));

  const grossSubtotal =
    baseCityTotal + outOfTownSurchargeFcfa + driverMissionFeeFcfa + pickupApproachFeeFcfa;

  // B2B corporate clients receive a 12% negotiated fleet rate discount
  const b2bDiscountFcfa = isB2B ? Math.round(grossSubtotal * 0.12) : 0;
  const totalPriceFcfa = grossSubtotal - b2bDiscountFcfa;

  return {
    effectiveWithDriver,
    dailyRateAppliedFcfa:
      travelZone === 'OUT_OF_TOWN' ? vehicle.outOfTownRateFcfa : vehicle.cityRateFcfa,
    baseRentalFcfa: baseCityTotal,
    outOfTownSurchargeFcfa,
    driverMissionFeeFcfa,
    pickupApproachFeeFcfa,
    b2bDiscountFcfa,
    totalPriceFcfa,
    cautionFcfa: vehicle.cautionFcfa,
  };
}

/**
 * Resolves the effective driver for a vehicle following the Golden Rule:
 * 1 Titular Driver per Vehicle + Pool of 2-3 Backup Surplus Drivers.
 * If the titular driver is on SICK_LEAVE or OFF_DUTY, automatically assigns an available backup driver.
 */
export function resolveEffectiveDriver(
  vehicle: Vehicle,
  drivers: Driver[]
): {
  driver: Driver;
  isBackupAssigned: boolean;
  titularDriver: Driver | undefined;
} {
  const titularDriver = drivers.find((d) => d.id === vehicle.primaryDriverId);

  if (vehicle.backupDriverOverrideId) {
    const overrideDriver = drivers.find((d) => d.id === vehicle.backupDriverOverrideId);
    if (overrideDriver) {
      return {
        driver: overrideDriver,
        isBackupAssigned: overrideDriver.id !== titularDriver?.id,
        titularDriver,
      };
    }
  }

  if (titularDriver && titularDriver.status !== 'SICK_LEAVE' && titularDriver.status !== 'OFF_DUTY') {
    return {
      driver: titularDriver,
      isBackupAssigned: false,
      titularDriver,
    };
  }

  // Find available backup driver matching license requirement (Permis D for CAR)
  const availableBackup = drivers.find(
    (d) =>
      d.driverType === 'BACKUP_SURPLUS' &&
      d.status === 'ACTIVE' &&
      (!vehicle.requiresLicenseD || d.licenseCategory === 'D')
  );

  if (availableBackup) {
    return {
      driver: availableBackup,
      isBackupAssigned: true,
      titularDriver,
    };
  }

  // Fallback to any backup driver if all active are busy
  const anyBackup =
    drivers.find((d) => d.driverType === 'BACKUP_SURPLUS') ||
    titularDriver ||
    drivers[0];

  return {
    driver: anyBackup,
    isBackupAssigned: anyBackup.id !== titularDriver?.id,
    titularDriver,
  };
}

export const CANCELLATION_GRACE_WINDOW_MINUTES = 15;

/**
 * Règle d'Annulation Stricte 15 Minutes (Cadja Auto SARL) :
 * - Le client dispose de 15 minutes à compter de la validation de la commande (`createdAtIso`) pour annuler et être remboursé à 100% de l'argent de la commande (`paidRentalFcfa`).
 * - Si après ces 15 minutes la commande n'est pas annulée : l'argent de la commande (`paidRentalFcfa`) n'est PLUS remboursé (0 FCFA remboursé / 100% conservé), même si le client annule après les 15 minutes ou ne se présente pas au départ (No-Show).
 */
export function calculateCancellationRefund(
  createdAtIso: string,
  nowIso: string,
  paidRentalFcfa: number,
  cautionFcfa: number,
  startDateIso?: string
): {
  within15MinWindow: boolean;
  elapsedMinutes: number;
  remainingSeconds: number;
  remainingMinutesFormatted: string;
  hoursRemaining: number;
  tier: 'FREE_FULL_REFUND' | 'NON_REFUNDABLE_RENTAL';
  tierLabel: string;
  noShowPolicyText: string;
  penaltyPct: number;
  penaltyAmountFcfa: number;
  rentalRefundFcfa: number;
  cautionRefundFcfa: number;
  totalRefundFcfa: number;
} {
  const createdMs = new Date(createdAtIso).getTime();
  const nowMs = new Date(nowIso).getTime();
  const startMs = startDateIso ? new Date(startDateIso).getTime() : createdMs;
  const hoursRemaining = Math.max(0, Math.round(((startMs - nowMs) / (3600 * 1000)) * 10) / 10);

  const elapsedMs = Math.max(0, nowMs - createdMs);
  const elapsedMinutes = Math.round((elapsedMs / (60 * 1000)) * 10) / 10;
  const windowMs = CANCELLATION_GRACE_WINDOW_MINUTES * 60 * 1000;
  const within15MinWindow = elapsedMs <= windowMs;
  const remainingMs = Math.max(0, windowMs - elapsedMs);
  const remainingSeconds = within15MinWindow ? Math.ceil(remainingMs / 1000) : 0;

  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  const remainingMinutesFormatted = within15MinWindow
    ? `${mins} min ${String(secs).padStart(2, '0')} s`
    : '0 min 00 s (Délai de 15 min expiré)';

  if (within15MinWindow) {
    return {
      within15MinWindow: true,
      elapsedMinutes,
      remainingSeconds,
      remainingMinutesFormatted,
      hoursRemaining,
      tier: 'FREE_FULL_REFUND',
      tierLabel: `Dans le délai de 15 minutes (${remainingMinutesFormatted} restantes) : Argent de la commande remboursé à 100%`,
      noShowPolicyText:
        'Vous avez 15 minutes après la commande pour l’annuler et être remboursé. Si après ces 15 minutes la commande n’est pas annulée, l’argent de la commande n’est pas remboursé, même si le client ne vient pas.',
      penaltyPct: 0,
      penaltyAmountFcfa: 0,
      rentalRefundFcfa: paidRentalFcfa,
      cautionRefundFcfa: cautionFcfa,
      totalRefundFcfa: paidRentalFcfa,
    };
  }

  return {
    within15MinWindow: false,
    elapsedMinutes,
    remainingSeconds: 0,
    remainingMinutesFormatted,
    hoursRemaining,
    tier: 'NON_REFUNDABLE_RENTAL',
    tierLabel:
      'Délai de 15 minutes dépassé : Argent de la commande NON remboursé (0 FCFA), même si le client ne vient pas',
    noShowPolicyText:
      'Les 15 minutes d’annulation sont dépassées : l’argent de la commande n’est pas remboursé (0 FCFA), même en cas d’annulation tardive ou si le client ne se présente pas (No-Show).',
    penaltyPct: 100,
    penaltyAmountFcfa: paidRentalFcfa,
    rentalRefundFcfa: 0,
    cautionRefundFcfa: cautionFcfa,
    totalRefundFcfa: 0,
  };
}

/**
 * Overtime & Delay Calculation:
 * 45 minutes free tolerance. Beyond 45 minutes: hourly overtime rate (15% of daily rate per started hour),
 * capped at a full extra day if >= 5 hours late.
 */
export function calculateOvertimePenalty(
  overtimeMinutes: number,
  dailyRateFcfa: number
): {
  withinGracePeriod: boolean;
  billableMinutes: number;
  billableHours: number;
  switchedToExtraDay: boolean;
  penaltyFcfa: number;
  explanation: string;
} {
  if (overtimeMinutes <= OVERTIME_GRACE_MINUTES) {
    return {
      withinGracePeriod: true,
      billableMinutes: 0,
      billableHours: 0,
      switchedToExtraDay: false,
      penaltyFcfa: 0,
      explanation: `Dans la période de tolérance gratuite (${overtimeMinutes} min ≤ ${OVERTIME_GRACE_MINUTES} min).`,
    };
  }

  const billableMinutes = overtimeMinutes - OVERTIME_GRACE_MINUTES;
  const billableHours = Math.ceil(billableMinutes / 60);
  const hourlyPenalty = Math.round(dailyRateFcfa * 0.15);

  if (billableHours >= 5) {
    return {
      withinGracePeriod: false,
      billableMinutes,
      billableHours,
      switchedToExtraDay: true,
      penaltyFcfa: dailyRateFcfa,
      explanation: `Dépassement majeur (${overtimeMinutes} min) : Bascule automatique sur 1 journée additionnelle complète.`,
    };
  }

  const penaltyFcfa = hourlyPenalty * billableHours;
  return {
    withinGracePeriod: false,
    billableMinutes,
    billableHours,
    switchedToExtraDay: false,
    penaltyFcfa,
    explanation: `${billableHours}h facturée(s) au-delà des 45 min de tolérance (${formatFcfa(hourlyPenalty)}/h).`,
  };
}

/**
 * Analytical Accounting per Vehicle:
 * Gross Revenue (Historical + Active/Completed Bookings + Non-Refundable Cancelled Bookings > 15 min) - Direct Expenses = Real Net Profit per Vehicle
 */
export function calculateVehicleProfitability(
  vehicle: Vehicle,
  bookings: Booking[],
  expenses: VehicleExpense[]
): {
  vehicleId: string;
  grossRevenueFcfa: number;
  totalExpensesFcfa: number;
  netProfitFcfa: number;
  profitMarginPct: number;
  expensesByType: Record<ExpenseType, number>;
} {
  const bookingsRevenue = bookings
    .filter(
      (b) =>
        b.vehicleId === vehicle.id &&
        (b.status !== 'CANCELLED' || b.nonRefundableOrderRetained === true)
    )
    .reduce(
      (sum, b) =>
        sum +
        (b.status === 'CANCELLED' && b.nonRefundableOrderRetained
          ? b.paidAmountFcfa
          : b.totalPriceFcfa + (b.overtimeFeeFcfa || 0)),
      0
    );

  const grossRevenueFcfa = vehicle.historicalGrossRevenueFcfa + bookingsRevenue;

  const expensesByType: Record<ExpenseType, number> = {
    LAVAGE: 0,
    VIDANGE: 0,
    ASSURANCE: 0,
    CARBURANT: 0,
    PNEUS: 0,
    REPARATION: 0,
  };

  let totalExpensesFcfa = 0;
  for (const exp of expenses) {
    if (exp.vehicleId === vehicle.id) {
      expensesByType[exp.type] = (expensesByType[exp.type] || 0) + exp.amountFcfa;
      totalExpensesFcfa += exp.amountFcfa;
    }
  }

  const netProfitFcfa = grossRevenueFcfa - totalExpensesFcfa;
  const profitMarginPct =
    grossRevenueFcfa > 0 ? Math.round((netProfitFcfa / grossRevenueFcfa) * 1000) / 10 : 0;

  return {
    vehicleId: vehicle.id,
    grossRevenueFcfa,
    totalExpensesFcfa,
    netProfitFcfa,
    profitMarginPct,
    expensesByType,
  };
}

/**
 * Evaluates client notifications when a vehicle & driver are allocated:
 * 1) Checks whether the vehicle is delivered (`departureCertifiedAt` or status === 'IN_PROGRESS').
 *    If not delivered yet, generates a "Véhicule non livré" notification details.
 * 2) Computes the remaining time with the vehicle (`endDateIso` - now, or `simulatedRemainingHoursOverride`)
 *    and checks the 12-hour pre-end alert window with 3-hour intervals (T-12h, T-9h, T-6h, T-3h).
 */
export function evaluateRentalDeliveryAndEndNotifications(
  booking: Booking,
  nowIso: string = '2026-11-04T09:00:00.000Z'
): {
  isDelivered: boolean;
  deliveryStatusLabel: string;
  remainingHoursExact: number;
  remainingTimeFormatted: string;
  isWithin12hWindow: boolean;
  active3hSlot: 'T-12h' | 'T-9h' | 'T-6h' | 'T-3h' | 'T-0h' | null;
  all3hScheduleSlots: Array<{
    slot: 'T-12h' | 'T-9h' | 'T-6h' | 'T-3h';
    hoursBeforeEnd: number;
    scheduledTimeIso: string;
    isReached: boolean;
    isCurrentSlot: boolean;
  }>;
  nextNotificationInHours: number | null;
  statusBannerMessage: string;
} {
  const isDelivered =
    Boolean(booking.departureCertifiedAt) || booking.status === 'IN_PROGRESS';

  const endMs = new Date(booking.endDateIso).getTime();
  const nowMs = new Date(nowIso).getTime();

  const rawRemainingHours =
    typeof booking.simulatedRemainingHoursOverride === 'number'
      ? booking.simulatedRemainingHoursOverride
      : Math.max(0, (endMs - nowMs) / (3600 * 1000));

  const remainingHoursExact = Math.round(rawRemainingHours * 10) / 10;
  const wholeHours = Math.floor(rawRemainingHours);
  const mins = Math.round((rawRemainingHours - wholeHours) * 60);
  const remainingTimeFormatted =
    rawRemainingHours <= 0
      ? '0h 00min (Échéance atteinte)'
      : `${wholeHours}h ${String(mins).padStart(2, '0')}min`;

  const isWithin12hWindow = rawRemainingHours > 0 && rawRemainingHours <= 12;

  let active3hSlot: 'T-12h' | 'T-9h' | 'T-6h' | 'T-3h' | 'T-0h' | null = null;
  if (rawRemainingHours <= 0) {
    active3hSlot = 'T-0h';
  } else if (rawRemainingHours <= 3) {
    active3hSlot = 'T-3h';
  } else if (rawRemainingHours <= 6) {
    active3hSlot = 'T-6h';
  } else if (rawRemainingHours <= 9) {
    active3hSlot = 'T-9h';
  } else if (rawRemainingHours <= 12) {
    active3hSlot = 'T-12h';
  }

  const slotHours: Array<{ slot: 'T-12h' | 'T-9h' | 'T-6h' | 'T-3h'; hoursBeforeEnd: number }> = [
    { slot: 'T-12h', hoursBeforeEnd: 12 },
    { slot: 'T-9h', hoursBeforeEnd: 9 },
    { slot: 'T-6h', hoursBeforeEnd: 6 },
    { slot: 'T-3h', hoursBeforeEnd: 3 },
  ];

  const all3hScheduleSlots = slotHours.map((item) => {
    const scheduledMs = endMs - item.hoursBeforeEnd * 3600 * 1000;
    const isReached = rawRemainingHours <= item.hoursBeforeEnd;
    const isCurrentSlot = active3hSlot === item.slot;
    return {
      slot: item.slot,
      hoursBeforeEnd: item.hoursBeforeEnd,
      scheduledTimeIso: new Date(scheduledMs).toISOString(),
      isReached,
      isCurrentSlot,
    };
  });

  let nextNotificationInHours: number | null = null;
  if (rawRemainingHours > 12) {
    nextNotificationInHours = Math.round((rawRemainingHours - 12) * 10) / 10;
  } else if (rawRemainingHours > 9) {
    nextNotificationInHours = Math.round((rawRemainingHours - 9) * 10) / 10;
  } else if (rawRemainingHours > 6) {
    nextNotificationInHours = Math.round((rawRemainingHours - 6) * 10) / 10;
  } else if (rawRemainingHours > 3) {
    nextNotificationInHours = Math.round((rawRemainingHours - 3) * 10) / 10;
  } else if (rawRemainingHours > 0) {
    nextNotificationInHours = Math.round(rawRemainingHours * 10) / 10;
  }

  const deliveryStatusLabel = isDelivered
    ? 'Véhicule livré & remis au client (Course certifiée)'
    : booking.status === 'DRIVER_EN_ROUTE'
    ? 'Véhicule alloué non encore livré (Chauffeur en approche GPS)'
    : 'Véhicule & Chauffeur alloués — En attente de livraison au client';

  const statusBannerMessage = !isDelivered
    ? `Alerte Livraison : Véhicule et chauffeur alloués mais voiture non encore livrée au client. Temps total prévu avant fin de contrat : ${remainingTimeFormatted}.`
    : isWithin12hWindow
    ? `Alerte Fin de Location (${active3hSlot} · Rappel chaque 3h) : Il vous reste ${remainingTimeFormatted} avec la voiture.`
    : `Véhicule en votre possession. Temps restant avec la voiture : ${remainingTimeFormatted} (Rappels automatiques activés à -12h, -9h, -6h et -3h).`;

  return {
    isDelivered,
    deliveryStatusLabel,
    remainingHoursExact,
    remainingTimeFormatted,
    isWithin12hWindow,
    active3hSlot,
    all3hScheduleSlots,
    nextNotificationInHours,
    statusBannerMessage,
  };
}

/**
 * Computes the occupation status and end-of-utilization timestamps for a given vehicle:
 * - Finds all active/upcoming bookings (`CONFIRMED`, `DRIVER_EN_ROUTE`, `IN_PROGRESS`) for the vehicle.
 * - Returns `latestEndDateIso` (when the vehicle's current/scheduled utilization ends)
 *   and `earliestAvailableStartIso` (including the 1h30 mandatory buffer, or right after utilization end).
 */
export function getVehicleOccupationWindow(
  vehicle: Vehicle,
  bookings: Booking[]
): {
  isOccupied: boolean;
  activeBookingsCount: number;
  latestEndDateIso: string | null;
  earliestAvailableStartIso: string | null;
  formattedEndDate: string | null;
  formattedEarliestStart: string | null;
} {
  const activeBookings = bookings.filter(
    (b) =>
      b.vehicleId === vehicle.id &&
      (b.status === 'CONFIRMED' ||
        b.status === 'DRIVER_EN_ROUTE' ||
        b.status === 'IN_PROGRESS')
  );

  const isOccupied = vehicle.status === 'ON_RENTAL' || activeBookings.length > 0;

  if (!isOccupied) {
    return {
      isOccupied: false,
      activeBookingsCount: 0,
      latestEndDateIso: null,
      earliestAvailableStartIso: null,
      formattedEndDate: null,
      formattedEarliestStart: null,
    };
  }

  let latestEndMs = 0;
  let latestBufferMs = 0;

  for (const bkg of activeBookings) {
    const endMs = new Date(bkg.endDateIso).getTime();
    const bufMs = new Date(bkg.bufferEndIso || bkg.endDateIso).getTime();
    if (endMs > latestEndMs) latestEndMs = endMs;
    if (bufMs > latestBufferMs) latestBufferMs = bufMs;
  }

  // Fallback if vehicle is marked ON_RENTAL without a matching booking record
  if (latestEndMs === 0) {
    latestEndMs = new Date('2026-11-07T10:00:00.000Z').getTime();
    latestBufferMs = latestEndMs + BUFFER_TIME_MINUTES * 60 * 1000;
  }

  const latestEndDateIso = new Date(latestEndMs).toISOString();
  const earliestAvailableStartIso = new Date(
    Math.max(latestEndMs, latestBufferMs)
  ).toISOString();

  const formattedEndDate = new Date(latestEndDateIso).toLocaleString('fr-FR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
  const formattedEarliestStart = new Date(earliestAvailableStartIso).toLocaleString(
    'fr-FR',
    {
      dateStyle: 'short',
      timeStyle: 'short',
    }
  );

  return {
    isOccupied: true,
    activeBookingsCount: activeBookings.length,
    latestEndDateIso,
    earliestAvailableStartIso,
    formattedEndDate,
    formattedEarliestStart,
  };
}

/**
 * Validates that when a vehicle is currently occupied (`isOccupied`),
 * the client's requested `startDateIso` is strictly after the end of utilization of the vehicle (`latestEndDateIso`).
 */
export function validateVehicleBookingDateAgainstOccupation(
  vehicle: Vehicle,
  bookings: Booking[],
  requestedStartIso: string
): {
  isValid: boolean;
  isOccupied: boolean;
  latestEndDateIso: string | null;
  earliestAvailableStartIso: string | null;
  errorMessage: string | null;
} {
  const occ = getVehicleOccupationWindow(vehicle, bookings);
  if (!occ.isOccupied || !occ.latestEndDateIso) {
    return {
      isValid: true,
      isOccupied: false,
      latestEndDateIso: null,
      earliestAvailableStartIso: null,
      errorMessage: null,
    };
  }

  const reqStartMs = new Date(requestedStartIso).getTime();
  const endUsageMs = new Date(occ.latestEndDateIso).getTime();

  if (Number.isNaN(reqStartMs) || reqStartMs <= endUsageMs) {
    return {
      isValid: false,
      isOccupied: true,
      latestEndDateIso: occ.latestEndDateIso,
      earliestAvailableStartIso: occ.earliestAvailableStartIso,
      errorMessage: `Ce véhicule (${vehicle.brand} ${vehicle.model}) est occupé jusqu’au ${occ.formattedEndDate}. Vous devez obligatoirement choisir une date de départ après la fin de son utilisation (disponible dès le ${occ.formattedEarliestStart}).`,
    };
  }

  return {
    isValid: true,
    isOccupied: true,
    latestEndDateIso: occ.latestEndDateIso,
    earliestAvailableStartIso: occ.earliestAvailableStartIso,
    errorMessage: null,
  };
}

export const DRIVER_IMPEDIMENT_REASONS: Array<{
  id: string;
  label: string;
  description: string;
}> = [
  {
    id: 'MALADIE',
    label: 'Maladie / Urgence médicale',
    description: 'Indisponibilité pour raison de santé ou consultation médicale urgente',
  },
  {
    id: 'URGENCE_FAMILIALE',
    label: 'Urgence familiale grave / Événement familial',
    description: 'Hospitalisation d’un proche, décès ou obligation familiale impérieuse',
  },
  {
    id: 'CONVOCATION_OFFICIELLE',
    label: 'Convocation administrative, judiciaire ou renouvellement Permis/CNI',
    description: 'Obligation légale ou démarche administrative officielle à heure fixe',
  },
  {
    id: 'FATIGUE_SECURITE',
    label: 'Fatigue critique / Inaptitude temporaire sécurité routière',
    description: 'Application préventive du protocole sécurité routière (somnolence / baisse de vigilance)',
  },
  {
    id: 'PANNE_TRANSPORT_DOMICILE',
    label: 'Force majeure / Sinistre domicile ou trajet d’approche',
    description: 'Intempérie bloquante, sinistre au domicile ou impossibilité de rejoindre le garage',
  },
  {
    id: 'AUTRE',
    label: 'Autre empêchement valide (Saisie manuelle)',
    description: 'Précisez manuellement le motif d’empêchement à transmettre à la Direction',
  },
];

/**
 * Resolves the active booking for a given driver on the PWA terminal.
 * Rule:
 * - If the driver is unavailable (`SICK_LEAVE` or `OFF_DUTY`) or has been replaced by a backup driver (`replacedByBackupDriverId`),
 *   NO course is available to them until they click "Reprendre service" after recovery.
 * - Otherwise, returns the active booking directly assigned to `driver.id`, or on `driver.assignedVehicleId` ONLY if that booking is not assigned to another replacement driver.
 */
export function resolveDriverActiveBooking(
  driver: Driver,
  bookings: Booking[]
): Booking | null {
  if (
    driver.status === 'SICK_LEAVE' ||
    driver.status === 'OFF_DUTY' ||
    Boolean(driver.replacedByBackupDriverId)
  ) {
    return null;
  }

  const assignedDirectly = bookings.find(
    (b) =>
      b.driverId === driver.id &&
      b.status !== 'COMPLETED' &&
      b.status !== 'CANCELLED'
  );
  if (assignedDirectly) return assignedDirectly;

  if (driver.assignedVehicleId) {
    const onVehicle = bookings.find(
      (b) =>
        b.vehicleId === driver.assignedVehicleId &&
        (!b.driverId || b.driverId === driver.id) &&
        b.status !== 'COMPLETED' &&
        b.status !== 'CANCELLED'
    );
    if (onVehicle) return onVehicle;
  }

  return null;
}

/**
 * Pure state transformation when a titular driver declares an impediment (illness or other valid reason)
 * and a backup driver (`BACKUP_SURPLUS`) is assigned to replace them:
 * - The unavailable titular driver loses access to any active course until they click "Reprendre service".
 * - The backup driver becomes Temporary Titular (`temporaryTitularForVehicleId`) on the vehicle until the titular driver returns.
 */
export function applyTemporaryBackupReplacement(params: {
  drivers: Driver[];
  vehicles: Vehicle[];
  bookings: Booking[];
  bookingOrVehicleOrDriverId: string;
  explicitBackupDriverId?: string;
  impedimentReason?: string;
}): {
  drivers: Driver[];
  vehicles: Vehicle[];
  bookings: Booking[];
  oldDriver: Driver | undefined;
  chosenBackup: Driver | undefined;
  vehicle: Vehicle | undefined;
  matchingBooking: Booking | undefined;
} {
  const {
    drivers,
    vehicles,
    bookings,
    bookingOrVehicleOrDriverId,
    explicitBackupDriverId,
    impedimentReason,
  } = params;

  const matchingBooking = bookings.find(
    (b) =>
      b.id === bookingOrVehicleOrDriverId ||
      ((b.vehicleId === bookingOrVehicleOrDriverId || b.driverId === bookingOrVehicleOrDriverId) &&
        (b.status === 'CONFIRMED' || b.status === 'DRIVER_EN_ROUTE' || b.status === 'IN_PROGRESS'))
  );

  const targetDriver = drivers.find((d) => d.id === bookingOrVehicleOrDriverId);

  const vehicleId = matchingBooking
    ? matchingBooking.vehicleId
    : targetDriver?.assignedVehicleId
    ? targetDriver.assignedVehicleId
    : bookingOrVehicleOrDriverId;

  const vehicle =
    vehicles.find((v) => v.id === vehicleId) ||
    vehicles.find((v) => v.primaryDriverId === bookingOrVehicleOrDriverId);

  if (!vehicle) {
    return {
      drivers,
      vehicles,
      bookings,
      oldDriver: targetDriver,
      chosenBackup: undefined,
      vehicle: undefined,
      matchingBooking,
    };
  }

  const oldDriver =
    targetDriver ||
    drivers.find((d) => d.id === vehicle.primaryDriverId) ||
    drivers.find((d) => d.id === matchingBooking?.driverId);

  const chosenBackup =
    drivers.find((d) => d.id === explicitBackupDriverId) ||
    drivers.find(
      (d) =>
        d.driverType === 'BACKUP_SURPLUS' &&
        d.status !== 'SICK_LEAVE' &&
        d.status !== 'OFF_DUTY' &&
        !d.temporaryTitularForVehicleId &&
        (!vehicle.requiresLicenseD || d.licenseCategory === 'D')
    ) ||
    drivers.find(
      (d) =>
        d.driverType === 'BACKUP_SURPLUS' &&
        d.status !== 'SICK_LEAVE' &&
        d.status !== 'OFF_DUTY' &&
        (!vehicle.requiresLicenseD || d.licenseCategory === 'D')
    ) ||
    drivers.find((d) => d.driverType === 'BACKUP_SURPLUS');

  if (!chosenBackup) {
    return {
      drivers,
      vehicles,
      bookings,
      oldDriver,
      chosenBackup: undefined,
      vehicle,
      matchingBooking,
    };
  }

  const resolvedReason =
    impedimentReason?.trim() ||
    oldDriver?.unavailabilityReason ||
    'Empêchement valide déclaré (Continuité 100%)';

  const hasActiveTrip = bookings.some(
    (b) =>
      (b.vehicleId === vehicle.id || b.driverId === oldDriver?.id) &&
      (b.status === 'CONFIRMED' || b.status === 'DRIVER_EN_ROUTE' || b.status === 'IN_PROGRESS')
  );

  const nextDrivers = drivers.map((d) => {
    if (oldDriver && d.id === oldDriver.id) {
      return {
        ...d,
        status: 'SICK_LEAVE' as const,
        unavailabilityReason: resolvedReason,
        replacedByBackupDriverId: chosenBackup.id,
        replacedByBackupDriverName: chosenBackup.fullName,
      };
    }
    if (d.id === chosenBackup.id) {
      return {
        ...d,
        status: (hasActiveTrip ? 'ON_TRIP' : 'ACTIVE') as Driver['status'],
        assignedVehicleId: vehicle.id,
        temporaryTitularForVehicleId: vehicle.id,
        temporaryTitularReplacingDriverId: oldDriver?.id,
        temporaryTitularReplacingDriverName: oldDriver?.fullName,
      };
    }
    return d;
  });

  const nextVehicles = vehicles.map((v) =>
    v.id === vehicle.id
      ? {
          ...v,
          backupDriverOverrideId: chosenBackup.id,
        }
      : v
  );

  const nextBookings = bookings.map((b) => {
    if (
      (b.id === matchingBooking?.id ||
        b.vehicleId === vehicle.id ||
        (oldDriver && b.driverId === oldDriver.id)) &&
      b.status !== 'COMPLETED' &&
      b.status !== 'CANCELLED'
    ) {
      return {
        ...b,
        originalTitularDriverId: b.originalTitularDriverId || oldDriver?.id || b.driverId,
        driverId: chosenBackup.id,
      };
    }
    return b;
  });

  return {
    drivers: nextDrivers,
    vehicles: nextVehicles,
    bookings: nextBookings,
    oldDriver,
    chosenBackup,
    vehicle,
    matchingBooking,
  };
}

/**
 * Pure state transformation when an impeded titular driver recovers and clicks "Reprendre service":
 * - The titular driver becomes ACTIVE (or ON_TRIP if their vehicle has an ongoing course) and regains full habilitation.
 * - The backup driver who was Temporary Titular returns to the Backup Surplus Pool (`temporaryTitularForVehicleId = undefined`).
 * - Active/upcoming courses on the titular's vehicle return to the titular driver.
 */
export function restoreTitularDriverFromImpediment(params: {
  drivers: Driver[];
  vehicles: Vehicle[];
  bookings: Booking[];
  driverId: string;
}): {
  drivers: Driver[];
  vehicles: Vehicle[];
  bookings: Booking[];
  restoredDriver: Driver | undefined;
  releasedBackupDriver: Driver | undefined;
  vehicle: Vehicle | undefined;
} {
  const { drivers, vehicles, bookings, driverId } = params;
  const restoredDriver = drivers.find((d) => d.id === driverId);
  if (!restoredDriver) {
    return {
      drivers,
      vehicles,
      bookings,
      restoredDriver: undefined,
      releasedBackupDriver: undefined,
      vehicle: undefined,
    };
  }

  const vehicle = vehicles.find(
    (v) => v.primaryDriverId === driverId || v.id === restoredDriver.assignedVehicleId
  );

  const releasedBackupDriver = drivers.find(
    (d) =>
      d.id === restoredDriver.replacedByBackupDriverId ||
      d.temporaryTitularReplacingDriverId === driverId ||
      (vehicle && d.id === vehicle.backupDriverOverrideId)
  );

  const hasOngoingCourseOnVehicle = bookings.some(
    (b) =>
      (b.originalTitularDriverId === driverId ||
        (vehicle && b.vehicleId === vehicle.id)) &&
      (b.status === 'DRIVER_EN_ROUTE' || b.status === 'IN_PROGRESS')
  );

  const nextDrivers = drivers.map((d) => {
    if (d.id === driverId) {
      return {
        ...d,
        status: (hasOngoingCourseOnVehicle ? 'ON_TRIP' : 'ACTIVE') as Driver['status'],
        unavailabilityReason: undefined,
        replacedByBackupDriverId: undefined,
        replacedByBackupDriverName: undefined,
      };
    }
    if (releasedBackupDriver && d.id === releasedBackupDriver.id) {
      return {
        ...d,
        status: 'ACTIVE' as Driver['status'],
        assignedVehicleId: undefined,
        temporaryTitularForVehicleId: undefined,
        temporaryTitularReplacingDriverId: undefined,
        temporaryTitularReplacingDriverName: undefined,
      };
    }
    return d;
  });

  const nextVehicles = vehicles.map((v) =>
    v.primaryDriverId === driverId || v.id === vehicle?.id
      ? {
          ...v,
          backupDriverOverrideId: undefined,
        }
      : v
  );

  const nextBookings = bookings.map((b) => {
    if (
      b.status !== 'COMPLETED' &&
      b.status !== 'CANCELLED' &&
      (b.originalTitularDriverId === driverId ||
        (vehicle && b.vehicleId === vehicle.id && releasedBackupDriver && b.driverId === releasedBackupDriver.id))
    ) {
      return {
        ...b,
        driverId: driverId,
      };
    }
    return b;
  });

  return {
    drivers: nextDrivers,
    vehicles: nextVehicles,
    bookings: nextBookings,
    restoredDriver,
    releasedBackupDriver,
    vehicle,
  };
}

/**
 * Validates multi-booking sequential rules for a client and third-party beneficiaries:
 * 1. A client can order multiple courses, BUT if ordering for themselves (`!isForThirdParty`),
 *    their next booking MUST start strictly after their previous active booking ends (`requestedStartMs > latestEndMs`).
 *    Otherwise they cannot place the order unless they switch to ordering for another person (`isForThirdParty = true`).
 * 2. If ordering for another person (`isForThirdParty = true`), if that beneficiary is ALSO currently in an active course
 *    that ends after `requestedStartIso`, the order is blocked until after that beneficiary's current course ends.
 */
export function validatePassengerSequentialBookings(params: {
  bookings: Booking[];
  clientId: string;
  isForThirdParty: boolean;
  beneficiary?: {
    fullName: string;
    cniNumber: string;
    phone?: string;
  };
  requestedStartIso: string;
}): {
  isValid: boolean;
  conflictType: 'SELF_ALREADY_IN_COURSE' | 'BENEFICIARY_ALREADY_IN_COURSE' | null;
  conflictingBooking: Booking | null;
  latestEndDateIso: string | null;
  suggestedNextStartIso: string | null;
  formattedEndDate: string | null;
  formattedSuggestedStart: string | null;
  errorMessage: string | null;
} {
  const { bookings, clientId, isForThirdParty, beneficiary, requestedStartIso } = params;
  const reqStartMs = new Date(requestedStartIso).getTime();

  const activeBookings = bookings.filter(
    (b) =>
      b.status === 'CONFIRMED' ||
      b.status === 'DRIVER_EN_ROUTE' ||
      b.status === 'IN_PROGRESS'
  );

  if (!isForThirdParty) {
    // Check client's own active courses (where client is the passenger themselves)
    const selfActiveBookings = activeBookings.filter(
      (b) => b.clientId === clientId && !b.isForThirdParty
    );

    if (selfActiveBookings.length > 0) {
      let latestBooking = selfActiveBookings[0];
      let latestEndMs = new Date(latestBooking.endDateIso).getTime();

      for (const bkg of selfActiveBookings) {
        const endMs = new Date(bkg.endDateIso).getTime();
        if (endMs > latestEndMs) {
          latestEndMs = endMs;
          latestBooking = bkg;
        }
      }

      if (Number.isNaN(reqStartMs) || reqStartMs <= latestEndMs) {
        const latestEndDateIso = new Date(latestEndMs).toISOString();
        const suggestedNextStartIso = new Date(latestEndMs + 30 * 60 * 1000).toISOString();
        const formattedEndDate = new Date(latestEndDateIso).toLocaleString('fr-FR', {
          dateStyle: 'short',
          timeStyle: 'short',
        });
        const formattedSuggestedStart = new Date(suggestedNextStartIso).toLocaleString('fr-FR', {
          dateStyle: 'short',
          timeStyle: 'short',
        });

        return {
          isValid: false,
          conflictType: 'SELF_ALREADY_IN_COURSE',
          conflictingBooking: latestBooking,
          latestEndDateIso,
          suggestedNextStartIso,
          formattedEndDate,
          formattedSuggestedStart,
          errorMessage: `Vous avez déjà une course active (${latestBooking.reference}) jusqu’au ${formattedEndDate}. Votre prochaine commande personnelle doit obligatoirement être programmée après la fin de la précédente (dès le ${formattedSuggestedStart}), sauf si vous commandez pour une autre personne.`,
        };
      }
    }

    return {
      isValid: true,
      conflictType: null,
      conflictingBooking: null,
      latestEndDateIso: null,
      suggestedNextStartIso: null,
      formattedEndDate: null,
      formattedSuggestedStart: null,
      errorMessage: null,
    };
  }

  // Ordering for a third-party beneficiary: check if that person is ALSO already in an active course
  if (beneficiary) {
    const normName = beneficiary.fullName.trim().toLowerCase();
    const normCni = beneficiary.cniNumber.trim().toLowerCase();
    const normPhone = (beneficiary.phone || '').replace(/\s+/g, '');

    const matchingBeneficiaryBookings = activeBookings.filter((b) => {
      if (!b.isForThirdParty || !b.beneficiary) return false;
      const bName = b.beneficiary.fullName.trim().toLowerCase();
      const bCni = b.beneficiary.cniNumber.trim().toLowerCase();
      const bPhone = (b.beneficiary.phone || '').replace(/\s+/g, '');

      const cniMatch =
        normCni.length >= 3 &&
        bCni.length >= 3 &&
        bCni !== 'cni-en-attente' &&
        normCni === bCni;
      const nameMatch = normName.length >= 3 && bName.length >= 3 && normName === bName;
      const phoneMatch = normPhone.length >= 8 && bPhone.length >= 8 && normPhone === bPhone;

      return cniMatch || nameMatch || phoneMatch;
    });

    if (matchingBeneficiaryBookings.length > 0) {
      let latestBenBooking = matchingBeneficiaryBookings[0];
      let latestEndMs = new Date(latestBenBooking.endDateIso).getTime();

      for (const bkg of matchingBeneficiaryBookings) {
        const endMs = new Date(bkg.endDateIso).getTime();
        if (endMs > latestEndMs) {
          latestEndMs = endMs;
          latestBenBooking = bkg;
        }
      }

      if (Number.isNaN(reqStartMs) || reqStartMs <= latestEndMs) {
        const latestEndDateIso = new Date(latestEndMs).toISOString();
        const suggestedNextStartIso = new Date(latestEndMs + 30 * 60 * 1000).toISOString();
        const formattedEndDate = new Date(latestEndDateIso).toLocaleString('fr-FR', {
          dateStyle: 'short',
          timeStyle: 'short',
        });
        const formattedSuggestedStart = new Date(suggestedNextStartIso).toLocaleString('fr-FR', {
          dateStyle: 'short',
          timeStyle: 'short',
        });

        return {
          isValid: false,
          conflictType: 'BENEFICIARY_ALREADY_IN_COURSE',
          conflictingBooking: latestBenBooking,
          latestEndDateIso,
          suggestedNextStartIso,
          formattedEndDate,
          formattedSuggestedStart,
          errorMessage: `La personne pour qui vous commandez (${beneficiary.fullName}${
            beneficiary.cniNumber ? ` · CNI ${beneficiary.cniNumber}` : ''
          }) est déjà en course (${latestBenBooking.reference}) jusqu’au ${formattedEndDate}. Sa prochaine course doit obligatoirement débuter après la fin de sa course en cours (dès le ${formattedSuggestedStart}).`,
        };
      }
    }
  }

  return {
    isValid: true,
    conflictType: null,
    conflictingBooking: null,
    latestEndDateIso: null,
    suggestedNextStartIso: null,
    formattedEndDate: null,
    formattedSuggestedStart: null,
    errorMessage: null,
  };
}

/**
 * Verifies the departure security code presented to the driver to start the course.
 * When `isForThirdParty` is true, validates the anti-impersonation `beneficiaryVerificationCode` (or `startQrPinCode`)
 * to guarantee that no unauthorized third party can pose as the designated beneficiary.
 */
export function verifyPassengerDepartureCode(
  booking: Booking,
  enteredCode: string,
  viaQrScan = false
): {
  isValid: boolean;
  expectedCode: string;
  isThirdPartyProtected: boolean;
  message: string;
} {
  const expectedCode =
    booking.beneficiaryVerificationCode ||
    booking.beneficiary?.verificationCode ||
    booking.startQrPinCode;
  const isThirdPartyProtected = Boolean(booking.isForThirdParty && booking.beneficiary);
  const beneficiaryName = booking.beneficiary?.fullName || 'le bénéficiaire désigné';
  const beneficiaryCni = booking.beneficiary?.cniNumber || 'CNI vérifiée';

  if (viaQrScan) {
    return {
      isValid: true,
      expectedCode,
      isThirdPartyProtected,
      message: isThirdPartyProtected
        ? `Identité et QR Code de vérification validés pour ${beneficiaryName} (${beneficiaryCni}) sur ${booking.reference}.`
        : `Voiture livrée et prise en charge horodatée pour ${booking.reference}. Suivi du temps restant et rappels 12h avant la fin (écart 3h) actifs.`,
    };
  }

  const cleanEntered = enteredCode.trim();
  const isValid =
    cleanEntered.length > 0 &&
    (cleanEntered === expectedCode || cleanEntered === booking.startQrPinCode);

  if (!isValid) {
    return {
      isValid: false,
      expectedCode,
      isThirdPartyProtected,
      message: isThirdPartyProtected
        ? `Refus Anti-Usurpation : le code saisi (${cleanEntered || 'vide'}) ne correspond pas au Code de Vérification transmis au client pour ${beneficiaryName} (${booking.reference}).`
        : `Le code saisi (${cleanEntered || 'vide'}) ne correspond pas au PIN client de la commande ${booking.reference}.`,
    };
  }

  return {
    isValid: true,
    expectedCode,
    isThirdPartyProtected,
    message: isThirdPartyProtected
      ? `Code de Vérification #${expectedCode} et identité de ${beneficiaryName} (${beneficiaryCni}) validés. Départ de la course ${booking.reference} autorisé en toute sécurité.`
      : `Voiture livrée et prise en charge horodatée pour ${booking.reference}. Suivi du temps restant et rappels 12h avant la fin (écart 3h) actifs.`,
  };
}

export type MissionUsageId =
  | 'BUSINESS_URBAN'
  | 'VIP_WEDDING'
  | 'OFFROAD_MINE'
  | 'GROUP_EXCURSION';

export interface MissionUsagePreset {
  id: MissionUsageId;
  iconLabel: string;
  title: string;
  subtitle: string;
  category: VehicleCategory;
  travelZone: TravelZone;
  destinationCity: string;
  recommendedVehicleId: string;
  badgeText: string;
  featuredPackId?: string;
}

export const MISSION_USAGE_PRESETS: MissionUsagePreset[] = [
  {
    id: 'BUSINESS_URBAN',
    iconLabel: '🏢',
    title: 'Rendez-vous d’Affaires & Urbain',
    subtitle: 'Voitures de Tourisme (Berlines/Citadines) · Zone En Ville pré-sélectionnée',
    category: 'TOURISM',
    travelZone: 'CITY',
    destinationCity: 'Douala (Urbain)',
    recommendedVehicleId: 'veh-2',
    badgeText: 'Berline Climatisée · Tarif Urbain Optimisé',
  },
  {
    id: 'VIP_WEDDING',
    iconLabel: '👑',
    title: 'Cérémonie, Mariage & VIP',
    subtitle: 'SUV & Berlines Luxe · Pack Cortège Mariage / VIP avec chauffeur en costume',
    category: 'SUV',
    travelZone: 'CITY',
    destinationCity: 'Douala (Urbain)',
    recommendedVehicleId: 'veh-4',
    badgeText: 'Pack Cortège Mariage / VIP · Chauffeur en costume',
    featuredPackId: 'pack-wedding-vip',
  },
  {
    id: 'OFFROAD_MINE',
    iconLabel: '🏗️',
    title: 'Chantier, Mine & Piste Difficile',
    subtitle: 'Pick-ups 4x4 · Zone Hors-Ville / Interurbain pré-configurée',
    category: 'PICKUP',
    travelZone: 'OUT_OF_TOWN',
    destinationCity: 'Bafoussam / Hauts-Plateaux',
    recommendedVehicleId: 'veh-5',
    badgeText: 'Chauffeur certifié conduite tout-terrain',
  },
  {
    id: 'GROUP_EXCURSION',
    iconLabel: '🚌',
    title: 'Excursion & Délégation Groupe',
    subtitle: 'Minibus 15 pl. & Autocars 30 pl. · Transport collectif sécurisé',
    category: 'CAR',
    travelZone: 'OUT_OF_TOWN',
    destinationCity: 'Kribi',
    recommendedVehicleId: 'veh-7',
    badgeText: 'Chauffeur Permis D inclus',
  },
];

export function getMissionPresetConfig(missionId: MissionUsageId): MissionUsagePreset {
  return (
    MISSION_USAGE_PRESETS.find((m) => m.id === missionId) || MISSION_USAGE_PRESETS[0]
  );
}

export interface ClientVipTrustStatus {
  score: number;
  formattedScore: string;
  tierName: 'Statut Platinum' | 'Statut Gold' | 'Statut Standard' | 'Sous Vigilance';
  gaugePct: number;
  isVipUnlocked: boolean;
  outOfTownDiscountPct: number;
  priorityKycValidated: boolean;
  freeVehicleSwapUpgrade: boolean;
  benefits: {
    id: string;
    title: string;
    description: string;
    unlocked: boolean;
  }[];
}

export function calculateClientVipTrustProgram(internalTrustScore: number): ClientVipTrustStatus {
  const clamped = Math.max(1, Math.min(5, internalTrustScore));
  const gaugePct = Math.round((clamped / 5) * 100);
  const isPlatinum = clamped >= 4.75;
  const isGold = clamped >= 4.2 && clamped < 4.75;
  const isUnlocked = clamped >= 4.2;

  const tierName: ClientVipTrustStatus['tierName'] = isPlatinum
    ? 'Statut Platinum'
    : isGold
    ? 'Statut Gold'
    : clamped >= 3.2
    ? 'Statut Standard'
    : 'Sous Vigilance';

  const formattedScore = clamped.toFixed(2).replace(/\.00$/, '.0');

  return {
    score: clamped,
    formattedScore,
    tierName,
    gaugePct,
    isVipUnlocked: isUnlocked,
    outOfTownDiscountPct: isUnlocked ? 10 : 0,
    priorityKycValidated: isUnlocked,
    freeVehicleSwapUpgrade: isUnlocked,
    benefits: [
      {
        id: 'OUT_OF_TOWN_10',
        title: 'Réduction de -10% sur les locations Hors-Ville',
        description:
          'Remise fidélité appliquée sur vos déplacements interurbains (Kribi, Yaoundé, Bafoussam, Garoua).',
        unlocked: isUnlocked,
      },
      {
        id: 'PRIORITY_KYC',
        title: 'Validation KYC prioritaire',
        description:
          'Dossier CNI / Passeport pré-certifié permettant un départ immédiat sans file d’attente en agence.',
        unlocked: isUnlocked,
      },
      {
        id: 'FREE_SWAP_UPGRADE',
        title: 'Surclassement gratuit prioritaire en cas de Vehicle Swap',
        description:
          'Attribution prioritaire d’un véhicule de catégorie supérieure sans supplément en cas de remplacement.',
        unlocked: isUnlocked,
      },
    ],
  };
}

export function calculateB2BFleetPassSavings(params: {
  pickupsCount: number;
  carsCount: number;
  missionDaysPerMonth?: number;
}): {
  totalVehicles: number;
  missionDaysPerMonth: number;
  grossMonthlyCostFcfa: number;
  b2bDiscountSavingsFcfa: number;
  netMonthlyPassFcfa: number;
  deferredTreasurySavedFcfa: number;
  adminHoursSavedPerMonth: number;
  separateContractsAvoided: number;
} {
  const pickups = Math.max(0, params.pickupsCount);
  const cars = Math.max(0, params.carsCount);
  const days = Math.max(1, params.missionDaysPerMonth ?? 10);
  const totalVehicles = pickups + cars;

  // Average Hors-Ville daily rate: Pickup ~90 000 FCFA/j, Car ~130 000 FCFA/j
  const pickupDaily = 90000;
  const carDaily = 130000;

  const grossMonthlyCostFcfa = (pickups * pickupDaily + cars * carDaily) * days;
  const b2bDiscountSavingsFcfa = Math.round(grossMonthlyCostFcfa * 0.12);
  const netMonthlyPassFcfa = grossMonthlyCostFcfa - b2bDiscountSavingsFcfa;

  // Caution avoided upfront + deferred monthly billing
  const deferredTreasurySavedFcfa =
    pickups * 250000 + cars * 350000 + Math.round(netMonthlyPassFcfa * 0.5);

  // Each separate vehicle booking across the month typically takes ~4.5h of PO/invoice/caution reconciliation
  const separateContractsAvoided = Math.max(1, totalVehicles * 3);
  const adminHoursSavedPerMonth = Math.round(totalVehicles * 5.5);

  return {
    totalVehicles,
    missionDaysPerMonth: days,
    grossMonthlyCostFcfa,
    b2bDiscountSavingsFcfa,
    netMonthlyPassFcfa,
    deferredTreasurySavedFcfa,
    adminHoursSavedPerMonth,
    separateContractsAvoided,
  };
}




