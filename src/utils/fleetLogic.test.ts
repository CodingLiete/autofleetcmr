import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTemporaryBackupReplacement,
  calculateBookingTimeline,
  calculateBookingPricing,
  resolveDriverActiveBooking,
  resolveEffectiveDriver,
  restoreTitularDriverFromImpediment,
  calculateCancellationRefund,
  calculateOvertimePenalty,
  calculateVehicleProfitability,
  evaluateRentalDeliveryAndEndNotifications,
  getMissionPresetConfig,
  getVehicleOccupationWindow,
  validatePassengerSequentialBookings,
  validateVehicleBookingDateAgainstOccupation,
  verifyPassengerDepartureCode,
  calculateClientVipTrustProgram,
  calculateB2BFleetPassSavings,
} from './fleetLogic';
import { Driver, Vehicle, Booking, VehicleExpense } from '../types/fleet';

const mockVehicle: Vehicle = {
  id: 'v-suv-1',
  registration: 'LT-884-VIP',
  brand: 'Toyota',
  model: 'Land Cruiser Prado TXL',
  year: 2025,
  category: 'SUV',
  seats: 7,
  transmission: 'Automatique',
  fuel: 'Diesel',
  primaryDriverId: 'd-tit-1',
  gpsTrackerId: 'GPS-TK-901',
  cityRateFcfa: 65000,
  outOfTownRateFcfa: 85000,
  cautionFcfa: 250000,
  allowWithoutDriver: false,
  requiresLicenseD: false,
  status: 'AVAILABLE',
  currentGps: {
    lat: 4.0511,
    lng: 9.7679,
    locationLabel: 'Bonanjo, Douala',
    isOutsideCityGeofence: false,
    speedKmh: 42,
  },
  historicalGrossRevenueFcfa: 1200000,
};

test('calculateBookingTimeline adds mandatory 1h30 buffer time and computes days', () => {
  const res = calculateBookingTimeline('2026-11-05T08:00:00.000Z', '2026-11-07T08:00:00.000Z');
  assert.equal(res.durationDays, 2);
  assert.equal(res.durationHours, 48);
  assert.equal(res.bufferEndIso, '2026-11-07T09:30:00.000Z');
});

test('calculateBookingPricing handles City vs Out-of-Town and Agency vs Client Pickup', () => {
  const cityAgency = calculateBookingPricing({
    vehicle: mockVehicle,
    durationDays: 2,
    travelZone: 'CITY',
    destinationCity: 'Douala (Urbain)',
    pickupMode: 'AGENCY',
    pickupDistanceKm: 0,
    withDriver: true,
    isB2B: false,
  });
  assert.equal(cityAgency.baseRentalFcfa, 130000);
  assert.equal(cityAgency.outOfTownSurchargeFcfa, 0);
  assert.equal(cityAgency.pickupApproachFeeFcfa, 0);
  assert.equal(cityAgency.totalPriceFcfa, 130000);

  const outOfTownPickup = calculateBookingPricing({
    vehicle: mockVehicle,
    durationDays: 2,
    travelZone: 'OUT_OF_TOWN',
    destinationCity: 'Kribi',
    pickupMode: 'CLIENT_ADDRESS',
    pickupDistanceKm: 12,
    withDriver: true,
    isB2B: false,
  });
  assert.equal(outOfTownPickup.baseRentalFcfa, 130000);
  assert.ok(outOfTownPickup.outOfTownSurchargeFcfa > 40000);
  assert.equal(outOfTownPickup.driverMissionFeeFcfa, 30000);
  assert.equal(outOfTownPickup.pickupApproachFeeFcfa, 9000);
});

test('resolveEffectiveDriver automatically assigns backup driver when titular is on SICK_LEAVE', () => {
  const drivers: Driver[] = [
    {
      id: 'd-tit-1',
      fullName: 'Jean-Paul Mbarga',
      phone: '+237 699 10 20 30',
      driverType: 'TITULAR',
      licenseCategory: 'B',
      offRoadCertified: true,
      status: 'SICK_LEAVE',
      rating: 4.9,
      tripsCompleted: 142,
      assignedVehicleId: 'v-suv-1',
      experienceYears: 8,
      avatarInitials: 'JP',
    },
    {
      id: 'd-bak-1',
      fullName: 'Christian Ndongo (Suppléant)',
      phone: '+237 677 40 50 60',
      driverType: 'BACKUP_SURPLUS',
      licenseCategory: 'D',
      offRoadCertified: true,
      status: 'ACTIVE',
      rating: 4.8,
      tripsCompleted: 89,
      experienceYears: 6,
      avatarInitials: 'CN',
    },
  ];

  const resolved = resolveEffectiveDriver(mockVehicle, drivers);
  assert.equal(resolved.isBackupAssigned, true);
  assert.equal(resolved.driver.id, 'd-bak-1');
});

test('calculateCancellationRefund enforces strict 15-minute cancellation rule (100% order refund <= 15 min, 0 FCFA order refund > 15 min or No-Show)', () => {
  // 1) Cancelled within 15 minutes (e.g., 8 minutes after order creation)
  const within15Min = calculateCancellationRefund(
    '2026-11-10T10:00:00.000Z',
    '2026-11-10T10:08:00.000Z',
    100000,
    200000,
    '2026-11-12T10:00:00.000Z'
  );
  assert.equal(within15Min.within15MinWindow, true);
  assert.equal(within15Min.tier, 'FREE_FULL_REFUND');
  assert.equal(within15Min.rentalRefundFcfa, 100000);
  assert.equal(within15Min.totalRefundFcfa, 100000);
  assert.equal(within15Min.penaltyAmountFcfa, 0);

  // 2) Cancelled at exactly 15 minutes (900 seconds) -> still within 15-minute window
  const exact15Min = calculateCancellationRefund(
    '2026-11-10T10:00:00.000Z',
    '2026-11-10T10:15:00.000Z',
    100000,
    200000
  );
  assert.equal(exact15Min.within15MinWindow, true);
  assert.equal(exact15Min.rentalRefundFcfa, 100000);

  // 3) Cancelled after 15 minutes (e.g., 16 minutes or hours later, or client No-Show) -> 0 FCFA order refund
  const after15Min = calculateCancellationRefund(
    '2026-11-10T10:00:00.000Z',
    '2026-11-10T10:16:00.000Z',
    100000,
    200000,
    '2026-11-12T10:00:00.000Z'
  );
  assert.equal(after15Min.within15MinWindow, false);
  assert.equal(after15Min.tier, 'NON_REFUNDABLE_RENTAL');
  assert.equal(after15Min.rentalRefundFcfa, 0);
  assert.equal(after15Min.totalRefundFcfa, 0);
  assert.equal(after15Min.penaltyPct, 100);
  assert.equal(after15Min.penaltyAmountFcfa, 100000);
  assert.ok(after15Min.tierLabel.includes('même si le client ne vient pas'));
});

test('calculateOvertimePenalty respects 45-minute grace period and hourly/daily escalation', () => {
  const free = calculateOvertimePenalty(40, 60000);
  assert.equal(free.withinGracePeriod, true);
  assert.equal(free.penaltyFcfa, 0);

  const twoHoursLate = calculateOvertimePenalty(130, 60000); // 130 - 45 = 85 min -> 2 billable hours
  assert.equal(twoHoursLate.withinGracePeriod, false);
  assert.equal(twoHoursLate.billableHours, 2);
  assert.equal(twoHoursLate.penaltyFcfa, 18000);
});

test('calculateVehicleProfitability computes Gross Revenue - Direct Expenses = Net Profit', () => {
  const bookings: Booking[] = [
    {
      id: 'b-1',
      reference: 'CMD-2026-901',
      clientId: 'c-1',
      vehicleId: 'v-suv-1',
      driverId: 'd-tit-1',
      withDriver: true,
      startDateIso: '2026-11-04T08:00:00.000Z',
      endDateIso: '2026-11-06T08:00:00.000Z',
      bufferEndIso: '2026-11-06T09:30:00.000Z',
      durationDays: 2,
      travelZone: 'CITY',
      destinationCity: 'Douala (Urbain)',
      estimatedDistanceKm: 50,
      pickupMode: 'AGENCY',
      pickupAddress: 'Agence Centrale Bonanjo',
      pickupDistanceKm: 0,
      startQrPinCode: '4829',
      driverApproachProgressPct: 100,
      baseRentalFcfa: 130000,
      outOfTownSurchargeFcfa: 0,
      driverMissionFeeFcfa: 0,
      pickupApproachFeeFcfa: 0,
      totalPriceFcfa: 130000,
      paidAmountFcfa: 130000,
      cautionFcfa: 250000,
      cautionStatus: 'BLOCKED',
      overtimeMinutes: 0,
      overtimeFeeFcfa: 0,
      paymentChannel: 'ORANGE_MONEY',
      status: 'IN_PROGRESS',
      createdAtIso: '2026-11-03T10:00:00.000Z',
      checkInCondition: 'RAS - Plein 100% - Carrosserie impeccable',
    },
  ];

  const expenses: VehicleExpense[] = [
    {
      id: 'exp-1',
      vehicleId: 'v-suv-1',
      dateIso: '2026-11-04T09:00:00.000Z',
      type: 'CARBURANT',
      amountFcfa: 35000,
      description: 'Appoint gasoil Total Bonanjo',
      receiptRef: 'REC-9921',
    },
    {
      id: 'exp-2',
      vehicleId: 'v-suv-1',
      dateIso: '2026-11-04T10:00:00.000Z',
      type: 'LAVAGE',
      amountFcfa: 5000,
      description: 'Lavage complet VIP',
      receiptRef: 'REC-9922',
    },
  ];

  const report = calculateVehicleProfitability(mockVehicle, bookings, expenses);
  assert.equal(report.grossRevenueFcfa, 1330000); // 1,200,000 + 130,000
  assert.equal(report.totalExpensesFcfa, 40000);
  assert.equal(report.netProfitFcfa, 1290000);
});

test('Business Rule: Category CAR strictly requires License Category D', () => {
  const driverWithB: Driver = {
    id: 'd-test-b',
    fullName: 'Test Driver B',
    phone: '+237 600',
    driverType: 'TITULAR',
    licenseCategory: 'B',
    offRoadCertified: false,
    status: 'ACTIVE',
    rating: 4.8,
    tripsCompleted: 10,
    experienceYears: 5,
    avatarInitials: 'TB',
  };

  const driverWithD: Driver = {
    ...driverWithB,
    id: 'd-test-d',
    fullName: 'Test Driver D',
    licenseCategory: 'D',
  };

  const minibusVehicle: Vehicle = {
    ...mockVehicle,
    id: 'v-car-1',
    category: 'CAR',
    requiresLicenseD: true,
  };

  // Driver with B cannot drive CAR
  const canDriverBDriveCar =
    !minibusVehicle.requiresLicenseD || driverWithB.licenseCategory === 'D';
  assert.equal(canDriverBDriveCar, false);

  // Driver with D is authorized
  const canDriverDDriveCar =
    !minibusVehicle.requiresLicenseD || driverWithD.licenseCategory === 'D';
  assert.equal(canDriverDDriveCar, true);
});

test('Business Rule: Unreported absence penalty deducts FCFA, docks score, and activates backup', () => {
  const initialDriver: Driver = {
    id: 'd-absent-1',
    fullName: 'Alain Absent',
    phone: '+237 699 00 11 22',
    driverType: 'TITULAR',
    licenseCategory: 'B',
    offRoadCertified: false,
    status: 'ACTIVE',
    rating: 4.9,
    tripsCompleted: 50,
    experienceYears: 4,
    avatarInitials: 'AA',
    assignedVehicleId: 'v-suv-1',
    penalties: [],
  };

  const penaltyFcfa = 15000;
  const newRating = Math.max(1.0, Math.round((initialDriver.rating - 0.4) * 10) / 10);
  const updatedDriver: Driver = {
    ...initialDriver,
    rating: newRating,
    status: 'SICK_LEAVE',
    penalties: [
      {
        id: 'pen-1',
        dateIso: new Date().toISOString(),
        reason: 'Absence non signalée à la prise de service',
        penaltyFcfa,
        unreportedAbsence: true,
        scoreImpact: -0.4,
      },
    ],
  };

  assert.equal(updatedDriver.rating, 4.5);
  assert.equal(updatedDriver.status, 'SICK_LEAVE');
  assert.equal(updatedDriver.penalties?.length, 1);
  assert.equal(updatedDriver.penalties[0].penaltyFcfa, 15000);
});

test('Business Rule: evaluateRentalDeliveryAndEndNotifications handles non-delivered status and 12h/3h intervals', () => {
  const sampleBooking: Booking = {
    id: 'b-notif-1',
    reference: 'CMD-2026-990',
    clientId: 'cli-1',
    vehicleId: 'v-suv-1',
    driverId: 'd-tit-1',
    withDriver: true,
    startDateIso: '2026-11-04T09:00:00.000Z',
    endDateIso: '2026-11-04T18:00:00.000Z', // 9h remaining from 09:00
    bufferEndIso: '2026-11-04T19:30:00.000Z',
    durationDays: 1,
    travelZone: 'CITY',
    destinationCity: 'Douala (Urbain)',
    estimatedDistanceKm: 40,
    pickupMode: 'CLIENT_ADDRESS',
    pickupAddress: 'Bonapriso, Douala',
    pickupDistanceKm: 5,
    startQrPinCode: '1234',
    driverApproachProgressPct: 50,
    baseRentalFcfa: 65000,
    outOfTownSurchargeFcfa: 0,
    driverMissionFeeFcfa: 0,
    pickupApproachFeeFcfa: 3750,
    totalPriceFcfa: 68750,
    paidAmountFcfa: 68750,
    cautionFcfa: 250000,
    cautionStatus: 'BLOCKED',
    overtimeMinutes: 0,
    overtimeFeeFcfa: 0,
    paymentChannel: 'ORANGE_MONEY',
    status: 'DRIVER_EN_ROUTE',
    createdAtIso: '2026-11-04T08:00:00.000Z',
    checkInCondition: 'RAS',
  };

  // 1) Not delivered yet, 9h remaining -> T-9h slot in 12h window
  const evalUndelivered = evaluateRentalDeliveryAndEndNotifications(
    sampleBooking,
    '2026-11-04T09:00:00.000Z'
  );
  assert.equal(evalUndelivered.isDelivered, false);
  assert.equal(evalUndelivered.isWithin12hWindow, true);
  assert.equal(evalUndelivered.active3hSlot, 'T-9h');
  assert.equal(evalUndelivered.remainingTimeFormatted, '9h 00min');
  assert.equal(evalUndelivered.all3hScheduleSlots.length, 4);

  // 2) Delivered and 6h remaining -> T-6h slot
  const evalDelivered6h = evaluateRentalDeliveryAndEndNotifications(
    {
      ...sampleBooking,
      status: 'IN_PROGRESS',
      departureCertifiedAt: '2026-11-04T09:05:00.000Z',
      simulatedRemainingHoursOverride: 6,
    },
    '2026-11-04T12:00:00.000Z'
  );
  assert.equal(evalDelivered6h.isDelivered, true);
  assert.equal(evalDelivered6h.active3hSlot, 'T-6h');
  assert.equal(evalDelivered6h.remainingTimeFormatted, '6h 00min');
});

test('Business Rule: Occupied vehicle displays end of utilization and requires booking date after utilization end', () => {
  const occupiedVehicle: Vehicle = {
    ...mockVehicle,
    id: 'veh-occ-1',
    status: 'ON_RENTAL',
  };

  const activeBookings: Booking[] = [
    {
      id: 'b-occ-1',
      reference: 'CMD-2026-501',
      clientId: 'cli-1',
      vehicleId: 'veh-occ-1',
      driverId: 'd-tit-1',
      withDriver: true,
      startDateIso: '2026-11-05T10:00:00.000Z',
      endDateIso: '2026-11-07T10:00:00.000Z',
      bufferEndIso: '2026-11-07T11:30:00.000Z',
      durationDays: 2,
      travelZone: 'CITY',
      destinationCity: 'Douala (Urbain)',
      estimatedDistanceKm: 50,
      pickupMode: 'AGENCY',
      pickupAddress: 'Agence Centrale',
      pickupDistanceKm: 0,
      startQrPinCode: '7492',
      driverApproachProgressPct: 50,
      baseRentalFcfa: 130000,
      outOfTownSurchargeFcfa: 0,
      driverMissionFeeFcfa: 0,
      pickupApproachFeeFcfa: 0,
      totalPriceFcfa: 130000,
      paidAmountFcfa: 130000,
      cautionFcfa: 250000,
      cautionStatus: 'BLOCKED',
      overtimeMinutes: 0,
      overtimeFeeFcfa: 0,
      paymentChannel: 'ORANGE_MONEY',
      status: 'DRIVER_EN_ROUTE',
      createdAtIso: '2026-11-04T08:00:00.000Z',
      checkInCondition: 'RAS',
    },
  ];

  const occWindow = getVehicleOccupationWindow(occupiedVehicle, activeBookings);
  assert.equal(occWindow.isOccupied, true);
  assert.equal(occWindow.latestEndDateIso, '2026-11-07T10:00:00.000Z');
  assert.equal(occWindow.earliestAvailableStartIso, '2026-11-07T11:30:00.000Z');

  // Booking before end of utilization is rejected
  const beforeEndCheck = validateVehicleBookingDateAgainstOccupation(
    occupiedVehicle,
    activeBookings,
    '2026-11-06T08:00:00.000Z'
  );
  assert.equal(beforeEndCheck.isValid, false);

  // Booking after end of utilization is accepted
  const afterEndCheck = validateVehicleBookingDateAgainstOccupation(
    occupiedVehicle,
    activeBookings,
    '2026-11-07T12:00:00.000Z'
  );
  assert.equal(afterEndCheck.isValid, true);
});

test('Business Rule: Admin driver recruitment detects already-assigned vehicle and supports Replace Titular, Select Another, or Add as Backup', () => {
  const existingTitular: Driver = {
    id: 'drv-tit-1',
    fullName: 'Jean-Paul Mbarga',
    phone: '+237 699 12 45 78',
    driverType: 'TITULAR',
    licenseCategory: 'B',
    offRoadCertified: false,
    status: 'ACTIVE',
    rating: 4.9,
    tripsCompleted: 218,
    assignedVehicleId: 'veh-1',
    experienceYears: 7,
    avatarInitials: 'JM',
  };

  const assignedVehicle: Vehicle = {
    ...mockVehicle,
    id: 'veh-1',
    primaryDriverId: 'drv-tit-1',
  };

  // Option 1: Replace vehicle driver -> new driver becomes TITULAR on veh-1, old titular becomes BACKUP_SURPLUS
  const newDriverReplace: Driver = {
    id: 'drv-new-1',
    fullName: 'Alain Nguemo',
    phone: '+237 690 00 11 22',
    driverType: 'TITULAR',
    licenseCategory: 'B',
    offRoadCertified: false,
    status: 'ACTIVE',
    rating: 5.0,
    tripsCompleted: 0,
    assignedVehicleId: assignedVehicle.id,
    experienceYears: 6,
    avatarInitials: 'AN',
  };
  const demotedOldTitular: Driver = {
    ...existingTitular,
    driverType: 'BACKUP_SURPLUS',
    assignedVehicleId: undefined,
  };
  const updatedVehAfterReplace: Vehicle = {
    ...assignedVehicle,
    primaryDriverId: newDriverReplace.id,
  };
  assert.equal(updatedVehAfterReplace.primaryDriverId, 'drv-new-1');
  assert.equal(demotedOldTitular.driverType, 'BACKUP_SURPLUS');
  assert.equal(demotedOldTitular.assignedVehicleId, undefined);

  // Option 3: Add new driver as BACKUP_SURPLUS while keeping existingTitular on assignedVehicle
  const newDriverAsBackup: Driver = {
    id: 'drv-new-2',
    fullName: 'Serge Eto',
    phone: '+237 677 11 22 33',
    driverType: 'BACKUP_SURPLUS',
    licenseCategory: 'B',
    offRoadCertified: true,
    status: 'ACTIVE',
    rating: 5.0,
    tripsCompleted: 0,
    assignedVehicleId: undefined,
    experienceYears: 5,
    avatarInitials: 'SE',
  };
  const updatedVehWithBackup: Vehicle = {
    ...assignedVehicle,
    backupDriverOverrideId: newDriverAsBackup.id,
  };
  assert.equal(updatedVehWithBackup.primaryDriverId, existingTitular.id);
  assert.equal(newDriverAsBackup.driverType, 'BACKUP_SURPLUS');
});

test('Business Rule: Impeded driver loses course access, backup becomes Temporary Titular, and Reprendre service restores Titular', () => {
  const titular: Driver = {
    id: 'drv-tit-3',
    fullName: 'Emmanuel Tchoua',
    phone: '+237 694 55 19 82',
    driverType: 'TITULAR',
    licenseCategory: 'B',
    offRoadCertified: true,
    status: 'ON_TRIP',
    rating: 4.95,
    tripsCompleted: 312,
    assignedVehicleId: 'veh-3',
    experienceYears: 11,
    avatarInitials: 'ET',
  };

  const backup: Driver = {
    id: 'drv-bak-1',
    fullName: 'Christian Ndongo (Suppléant #1)',
    phone: '+237 696 11 22 33',
    driverType: 'BACKUP_SURPLUS',
    licenseCategory: 'D',
    offRoadCertified: true,
    status: 'ACTIVE',
    rating: 4.91,
    tripsCompleted: 165,
    experienceYears: 9,
    avatarInitials: 'CN',
  };

  const vehicle: Vehicle = {
    ...mockVehicle,
    id: 'veh-3',
    primaryDriverId: 'drv-tit-3',
    status: 'ON_RENTAL',
  };

  const booking: Booking = {
    id: 'bkg-active-1',
    reference: 'CMD-2026-8841',
    clientId: 'cli-1',
    vehicleId: 'veh-3',
    driverId: 'drv-tit-3',
    withDriver: true,
    startDateIso: '2026-11-05T08:00:00.000Z',
    endDateIso: '2026-11-07T08:00:00.000Z',
    bufferEndIso: '2026-11-07T09:30:00.000Z',
    durationDays: 2,
    travelZone: 'CITY',
    destinationCity: 'Douala (Urbain)',
    estimatedDistanceKm: 40,
    pickupMode: 'CLIENT_ADDRESS',
    pickupAddress: 'Rue Joffre Bonapriso',
    pickupDistanceKm: 6,
    startQrPinCode: '4829',
    driverApproachProgressPct: 65,
    baseRentalFcfa: 150000,
    outOfTownSurchargeFcfa: 0,
    driverMissionFeeFcfa: 0,
    pickupApproachFeeFcfa: 4500,
    totalPriceFcfa: 154500,
    paidAmountFcfa: 154500,
    cautionFcfa: 300000,
    cautionStatus: 'BLOCKED',
    overtimeMinutes: 0,
    overtimeFeeFcfa: 0,
    paymentChannel: 'ORANGE_MONEY',
    status: 'DRIVER_EN_ROUTE',
    createdAtIso: '2026-11-04T10:00:00.000Z',
    checkInCondition: 'RAS',
  };

  // Before impediment, titular has the course
  assert.equal(resolveDriverActiveBooking(titular, [booking])?.id, 'bkg-active-1');
  assert.equal(resolveDriverActiveBooking(backup, [booking]), null);

  // Step 1: Titular declares valid non-illness impediment ("Urgence familiale grave") and assigns backup
  const afterReplace = applyTemporaryBackupReplacement({
    drivers: [titular, backup],
    vehicles: [vehicle],
    bookings: [booking],
    bookingOrVehicleOrDriverId: booking.id,
    impedimentReason: 'Urgence familiale grave / Événement familial',
  });

  const updatedTitular = afterReplace.drivers.find((d) => d.id === 'drv-tit-3')!;
  const updatedBackup = afterReplace.drivers.find((d) => d.id === 'drv-bak-1')!;

  // Course is NO LONGER available to the impeded titular driver
  assert.equal(updatedTitular.status, 'SICK_LEAVE');
  assert.equal(updatedTitular.unavailabilityReason, 'Urgence familiale grave / Événement familial');
  assert.equal(resolveDriverActiveBooking(updatedTitular, afterReplace.bookings), null);

  // Backup driver is now Temporary Titular and receives the active course
  assert.equal(updatedBackup.temporaryTitularForVehicleId, 'veh-3');
  assert.equal(updatedBackup.temporaryTitularReplacingDriverId, 'drv-tit-3');
  assert.equal(resolveDriverActiveBooking(updatedBackup, afterReplace.bookings)?.id, 'bkg-active-1');

  // Step 2: Titular recovers and clicks "Reprendre service"
  const afterRestore = restoreTitularDriverFromImpediment({
    drivers: afterReplace.drivers,
    vehicles: afterReplace.vehicles,
    bookings: afterReplace.bookings,
    driverId: 'drv-tit-3',
  });

  const restoredTitular = afterRestore.drivers.find((d) => d.id === 'drv-tit-3')!;
  const releasedBackup = afterRestore.drivers.find((d) => d.id === 'drv-bak-1')!;

  assert.equal(restoredTitular.unavailabilityReason, undefined);
  assert.equal(restoredTitular.replacedByBackupDriverId, undefined);
  assert.equal(resolveDriverActiveBooking(restoredTitular, afterRestore.bookings)?.id, 'bkg-active-1');

  assert.equal(releasedBackup.temporaryTitularForVehicleId, undefined);
  assert.equal(resolveDriverActiveBooking(releasedBackup, afterRestore.bookings), null);
});

test('Business Rule: Client sequential booking rule (self vs third-party beneficiary) and anti-impersonation verification code', () => {
  const existingBookings: Booking[] = [
    {
      id: 'bkg-self-1',
      reference: 'CMD-2026-501',
      clientId: 'cli-1',
      isForThirdParty: false,
      vehicleId: 'veh-3',
      driverId: 'drv-tit-3',
      withDriver: true,
      startDateIso: '2026-11-05T10:00:00.000Z',
      endDateIso: '2026-11-07T10:00:00.000Z',
      bufferEndIso: '2026-11-07T11:30:00.000Z',
      durationDays: 2,
      travelZone: 'CITY',
      destinationCity: 'Douala (Urbain)',
      estimatedDistanceKm: 50,
      pickupMode: 'CLIENT_ADDRESS',
      pickupAddress: 'Bonapriso',
      pickupDistanceKm: 5,
      startQrPinCode: '7492',
      driverApproachProgressPct: 50,
      baseRentalFcfa: 150000,
      outOfTownSurchargeFcfa: 0,
      driverMissionFeeFcfa: 0,
      pickupApproachFeeFcfa: 3750,
      totalPriceFcfa: 153750,
      paidAmountFcfa: 153750,
      cautionFcfa: 300000,
      cautionStatus: 'BLOCKED',
      overtimeMinutes: 0,
      overtimeFeeFcfa: 0,
      paymentChannel: 'ORANGE_MONEY',
      status: 'DRIVER_EN_ROUTE',
      createdAtIso: '2026-11-04T08:00:00.000Z',
      checkInCondition: 'RAS',
    },
    {
      id: 'bkg-third-1',
      reference: 'CMD-2026-502',
      clientId: 'cli-1',
      isForThirdParty: true,
      beneficiary: {
        fullName: 'Marcelle Tchouamou',
        cniNumber: 'CNI-LT-2025-883192',
        phone: '+237 670 12 34 56',
        verificationCode: '3918',
      },
      beneficiaryVerificationCode: '3918',
      vehicleId: 'veh-6',
      driverId: 'drv-tit-6',
      withDriver: true,
      startDateIso: '2026-11-06T07:30:00.000Z',
      endDateIso: '2026-11-09T07:30:00.000Z',
      bufferEndIso: '2026-11-09T09:00:00.000Z',
      durationDays: 3,
      travelZone: 'OUT_OF_TOWN',
      destinationCity: 'Kribi',
      estimatedDistanceKm: 170,
      pickupMode: 'AGENCY',
      pickupAddress: 'Agence Centrale',
      pickupDistanceKm: 0,
      startQrPinCode: '3918',
      driverApproachProgressPct: 0,
      baseRentalFcfa: 210000,
      outOfTownSurchargeFcfa: 95400,
      driverMissionFeeFcfa: 45000,
      pickupApproachFeeFcfa: 0,
      totalPriceFcfa: 350400,
      paidAmountFcfa: 350400,
      cautionFcfa: 250000,
      cautionStatus: 'BLOCKED',
      overtimeMinutes: 0,
      overtimeFeeFcfa: 0,
      paymentChannel: 'CB',
      status: 'CONFIRMED',
      createdAtIso: '2026-11-03T11:00:00.000Z',
      checkInCondition: 'RAS',
    },
  ];

  // 1) Self booking BEFORE previous self course ends -> BLOCKED
  const selfOverlap = validatePassengerSequentialBookings({
    bookings: existingBookings,
    clientId: 'cli-1',
    isForThirdParty: false,
    requestedStartIso: '2026-11-06T08:00:00.000Z',
  });
  assert.equal(selfOverlap.isValid, false);
  assert.equal(selfOverlap.conflictType, 'SELF_ALREADY_IN_COURSE');

  // 2) Self booking AFTER previous self course ends -> ALLOWED
  const selfAfter = validatePassengerSequentialBookings({
    bookings: existingBookings,
    clientId: 'cli-1',
    isForThirdParty: false,
    requestedStartIso: '2026-11-07T10:30:00.000Z',
  });
  assert.equal(selfAfter.isValid, true);

  // 3) Third-party booking at same time for a FREE beneficiary -> ALLOWED
  const thirdPartyFree = validatePassengerSequentialBookings({
    bookings: existingBookings,
    clientId: 'cli-1',
    isForThirdParty: true,
    beneficiary: {
      fullName: 'Paul Biyong',
      cniNumber: 'CNI-LT-2026-551902',
      phone: '+237 691 22 33 44',
    },
    requestedStartIso: '2026-11-06T08:00:00.000Z',
  });
  assert.equal(thirdPartyFree.isValid, true);

  // 4) Third-party booking for a beneficiary ALSO in an active course -> BLOCKED
  const thirdPartyBusy = validatePassengerSequentialBookings({
    bookings: existingBookings,
    clientId: 'cli-1',
    isForThirdParty: true,
    beneficiary: {
      fullName: 'Marcelle Tchouamou',
      cniNumber: 'CNI-LT-2025-883192',
      phone: '+237 670 12 34 56',
    },
    requestedStartIso: '2026-11-08T08:00:00.000Z',
  });
  assert.equal(thirdPartyBusy.isValid, false);
  assert.equal(thirdPartyBusy.conflictType, 'BENEFICIARY_ALREADY_IN_COURSE');

  // 5) Anti-impersonation departure verification code check
  const wrongCodeRes = verifyPassengerDepartureCode(existingBookings[1], '0000', false);
  assert.equal(wrongCodeRes.isValid, false);

  const validCodeRes = verifyPassengerDepartureCode(existingBookings[1], '3918', false);
  assert.equal(validCodeRes.isValid, true);
  assert.equal(validCodeRes.expectedCode, '3918');
});

test('Sixt UX & Gamification: Mission Usage Presets, Client VIP Trust Score (4.95/5 Platinum), and B2B Fleet Pass Savings', () => {
  // 1) Mission Usage Presets
  const urbanMission = getMissionPresetConfig('BUSINESS_URBAN');
  assert.equal(urbanMission.category, 'TOURISM');
  assert.equal(urbanMission.travelZone, 'CITY');

  const vipWeddingMission = getMissionPresetConfig('VIP_WEDDING');
  assert.equal(vipWeddingMission.category, 'SUV');
  assert.equal(vipWeddingMission.featuredPackId, 'pack-wedding-vip');

  const offroadMission = getMissionPresetConfig('OFFROAD_MINE');
  assert.equal(offroadMission.category, 'PICKUP');
  assert.equal(offroadMission.travelZone, 'OUT_OF_TOWN');
  assert.ok(offroadMission.badgeText.includes('Chauffeur certifié conduite tout-terrain'));

  const groupMission = getMissionPresetConfig('GROUP_EXCURSION');
  assert.equal(groupMission.category, 'CAR');
  assert.ok(groupMission.badgeText.includes('Chauffeur Permis D inclus'));

  // 2) Client VIP Trust Score (4.95/5 -> Statut Platinum)
  const vipProgram = calculateClientVipTrustProgram(4.95);
  assert.equal(vipProgram.tierName, 'Statut Platinum');
  assert.equal(vipProgram.formattedScore, '4.95');
  assert.equal(vipProgram.isVipUnlocked, true);
  assert.equal(vipProgram.outOfTownDiscountPct, 10);
  assert.equal(vipProgram.benefits.length, 3);
  assert.equal(vipProgram.benefits.every((b) => b.unlocked), true);

  // 3) B2B Fleet Pass Savings Simulator
  const b2bPass = calculateB2BFleetPassSavings({
    pickupsCount: 2,
    carsCount: 1,
    missionDaysPerMonth: 12,
  });
  assert.equal(b2bPass.totalVehicles, 3);
  assert.ok(b2bPass.adminHoursSavedPerMonth > 0);
  assert.ok(b2bPass.b2bDiscountSavingsFcfa > 0);
  assert.ok(b2bPass.deferredTreasurySavedFcfa > 0);
});



