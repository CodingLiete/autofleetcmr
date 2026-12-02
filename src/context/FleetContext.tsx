import React, { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react';
import {
  AppViewRole,
  BeneficiaryInfo,
  Booking,
  ChatMessage,
  ClientProfile,
  ClientRentalNotification,
  Driver,
  DriverPenalty,
  ExpenseType,
  GeofenceAlert,
  IncidentSwapRecord,
  PaymentChannel,
  PaymentTransaction,
  PickupMode,
  TravelZone,
  Vehicle,
  VehicleExpense,
  VehicleCategory,
  DriverType,
  LicenseCategory,
} from '../types/fleet';
import {
  INITIAL_BOOKINGS,
  INITIAL_CHAT_MESSAGES,
  INITIAL_CLIENTS,
  INITIAL_DRIVERS,
  INITIAL_EXPENSES,
  INITIAL_GEOFENCE_ALERTS,
  INITIAL_INCIDENT_SWAPS,
  INITIAL_PAYMENTS,
  INITIAL_VEHICLES,
} from '../data/initialData';
import {
  applyTemporaryBackupReplacement,
  calculateBookingTimeline,
  calculateCancellationRefund,
  calculateOvertimePenalty,
  evaluateRentalDeliveryAndEndNotifications,
  formatFcfa,
  resolveEffectiveDriver,
  restoreTitularDriverFromImpediment,
  verifyPassengerDepartureCode,
} from '../utils/fleetLogic';

export interface NotificationToast {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'success' | 'warning' | 'critical';
  timestamp: string;
}

interface CreateBookingInput {
  clientId: string;
  isForThirdParty?: boolean;
  beneficiary?: BeneficiaryInfo;
  vehicleId: string;
  withDriver: boolean;
  startDateIso: string;
  endDateIso: string;
  bufferEndIso: string;
  durationDays: number;
  travelZone: TravelZone;
  destinationCity: string;
  pickupMode: PickupMode;
  pickupAddress: string;
  pickupDistanceKm: number;
  baseRentalFcfa: number;
  outOfTownSurchargeFcfa: number;
  driverMissionFeeFcfa: number;
  pickupApproachFeeFcfa: number;
  totalPriceFcfa: number;
  paidAmountFcfa: number;
  cautionFcfa: number;
  paymentChannel: PaymentChannel;
  packName?: string;
  purchaseOrderRef?: string;
}

interface FleetContextType {
  activeRole: AppViewRole;
  setActiveRole: (role: AppViewRole) => void;
  vehicles: Vehicle[];
  drivers: Driver[];
  clients: ClientProfile[];
  bookings: Booking[];
  expenses: VehicleExpense[];
  payments: PaymentTransaction[];
  incidentSwaps: IncidentSwapRecord[];
  geofenceAlerts: GeofenceAlert[];
  chatMessages: ChatMessage[];
  isHumanAgentConnected: boolean;
  notifications: NotificationToast[];
  activeClientId: string;
  setActiveClientId: (id: string) => void;
  activeDriverId: string;
  setActiveDriverId: (id: string) => void;
  preselectedVehicleId: string;
  setPreselectedVehicleId: (id: string) => void;

  // Actions
  createBooking: (input: CreateBookingInput) => Booking;
  createB2BBatchBookings: (inputs: CreateBookingInput[], poReference: string) => Booking[];
  cancelBooking: (
    bookingId: string,
    reason?: string,
    rescheduledDates?: { startDateIso: string; endDateIso?: string },
    forceAfter15MinNoShow?: boolean
  ) => void;
  reportClientNoShow: (bookingId: string) => void;
  rescheduleBooking: (bookingId: string, newStartDateIso: string, newEndDateIso: string, reason?: string) => void;
  reorderBooking: (pastBookingId: string) => Booking | null;
  triggerDriverEnRoute: (bookingId: string) => void;
  advanceDriverApproach: (bookingId: string) => void;
  validateDepartureWithPinOrQr: (bookingId: string, enteredPin: string, viaQrScan?: boolean) => boolean;
  notifyClientVehicleNotDelivered: (bookingId: string) => void;
  triggerEndCountdown3hNotification: (bookingId: string, simulatedHoursRemaining?: number) => void;
  declareDriverSickLeave: (driverId: string, reason?: string) => void;
  restoreDriverActive: (driverId: string) => void;
  performExpressSickReplacement: (
    bookingOrVehicleId: string,
    backupDriverId?: string,
    reason?: string
  ) => void;
  performVehicleBreakdownSwap: (bookingId: string, replacementVehicleId: string, reason?: string) => void;
  addVehicle: (vehicleData: {
    registration: string;
    brand: string;
    model: string;
    year: number;
    category: VehicleCategory;
    seats: number;
    transmission: 'Automatique' | 'Manuelle 4x4' | 'Manuelle';
    fuel: 'Essence' | 'Diesel';
    primaryDriverId?: string;
    cityRateFcfa: number;
    outOfTownRateFcfa: number;
    cautionFcfa: number;
    allowWithoutDriver: boolean;
    requiresLicenseD: boolean;
    promoteDriverToTitular?: boolean;
    imageUrl?: string;
  }) => Vehicle;
  updateVehiclePhoto: (vehicleId: string, imageUrl: string) => void;
  deleteVehicle: (vehicleId: string) => { success: boolean; message: string };
  deleteDriver: (driverId: string) => { success: boolean; message: string };
  reassignDriverToVehicle: (
    driverId: string,
    targetVehicleId: string,
    setAsTitular?: boolean
  ) => { success: boolean; message: string };
  applyDriverAbsencePenalty: (
    driverId: string,
    penaltyFcfa?: number,
    reason?: string
  ) => { success: boolean; message: string };
  recruitDriver: (driverData: {
    fullName: string;
    phone: string;
    driverType: DriverType;
    licenseCategory: LicenseCategory;
    offRoadCertified: boolean;
    experienceYears: number;
    assignedVehicleId?: string;
    photoUrl?: string;
    vehicleConflictResolution?: 'REPLACE_VEHICLE_DRIVER' | 'KEEP_AND_SELECT_OTHER' | 'ADD_AS_BACKUP';
  }) => Driver;
  updateDriverPhoto: (driverId: string, photoUrl: string) => void;
  addVehicleExpense: (params: {
    vehicleId: string;
    driverId?: string;
    type: ExpenseType;
    amountFcfa: number;
    description: string;
    receiptRef: string;
  }) => void;
  rateDriverFromClient: (bookingId: string, rating: number, comment: string) => void;
  rateClientFromDriver: (bookingId: string, rating: number, comment: string) => void;
  updateBookingOvertime: (bookingId: string, overtimeMinutes: number) => void;
  sendOvertimePaymentLink: (bookingId: string, channel: PaymentChannel) => void;
  deductOvertimeFromCaution: (bookingId: string) => void;
  simulateGeofenceBreach: (bookingId?: string) => void;
  acknowledgeGeofenceAlert: (alertId: string) => void;
  sendChatMessage: (text: string) => void;
  escalateToHumanAgent: () => void;
  dismissNotification: (id: string) => void;
}

const FleetContext = createContext<FleetContextType | null>(null);

export const FleetProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeRole, setActiveRole] = useState<AppViewRole>('FRONT_OFFICE');
  const [vehicles, setVehicles] = useState<Vehicle[]>(INITIAL_VEHICLES);
  const [drivers, setDrivers] = useState<Driver[]>(INITIAL_DRIVERS);
  const [clients, setClients] = useState<ClientProfile[]>(INITIAL_CLIENTS);
  const [bookings, setBookings] = useState<Booking[]>(INITIAL_BOOKINGS);
  const [expenses, setExpenses] = useState<VehicleExpense[]>(INITIAL_EXPENSES);
  const [payments, setPayments] = useState<PaymentTransaction[]>(INITIAL_PAYMENTS);
  const [incidentSwaps, setIncidentSwaps] = useState<IncidentSwapRecord[]>(INITIAL_INCIDENT_SWAPS);
  const [geofenceAlerts, setGeofenceAlerts] = useState<GeofenceAlert[]>(INITIAL_GEOFENCE_ALERTS);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(INITIAL_CHAT_MESSAGES);
  const [isHumanAgentConnected, setIsHumanAgentConnected] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<NotificationToast[]>([]);
  const [activeClientId, setActiveClientId] = useState<string>('cli-1');
  const [activeDriverId, setActiveDriverId] = useState<string>('drv-tit-3');
  const [preselectedVehicleId, setPreselectedVehicleId] = useState<string>('veh-1');

  const pushToast = useCallback(
    (title: string, message: string, severity: NotificationToast['severity'] = 'info') => {
      const now = new Date();
      const timeStr = now.toTimeString().slice(0, 5);
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setNotifications((prev) => [{ id, title, message, severity, timestamp: timeStr }, ...prev.slice(0, 4)]);
    },
    []
  );

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  // Automatic real-time progression:
  // 1) Advances Live Map GPS approach when driver is en route
  // 2) Automatically logs non-delivered vehicle alert & 12h pre-end (3h interval) notifications
  useEffect(() => {
    const timer = setInterval(() => {
      setBookings((prev) =>
        prev.map((b) => {
          if (b.status === 'CANCELLED' || b.status === 'COMPLETED') {
            return b;
          }

          let nextApproachPct = b.driverApproachProgressPct;
          if (b.status === 'DRIVER_EN_ROUTE' && b.driverApproachProgressPct < 100) {
            nextApproachPct = Math.min(100, b.driverApproachProgressPct + 5);
          }

          const evalInfo = evaluateRentalDeliveryAndEndNotifications(b);
          const existingLogs = b.clientAlertsLog || [];
          let updatedLogs = existingLogs;

          // Automatic notification if vehicle & driver are allocated but vehicle is not yet delivered
          const hasUndeliveredLog = existingLogs.some((a) => a.type === 'VEHICLE_NOT_DELIVERED');
          if (!evalInfo.isDelivered && !hasUndeliveredLog) {
            const veh = vehicles.find((v) => v.id === b.vehicleId);
            const drv = drivers.find((d) => d.id === b.driverId);
            const autoUndeliveredAlert: ClientRentalNotification = {
              id: `notif-auto-undeliv-${b.id}`,
              timestampIso: new Date().toISOString(),
              type: 'VEHICLE_NOT_DELIVERED',
              remainingTimeLabel: evalInfo.remainingTimeFormatted,
              title: `Véhicule & Chauffeur alloués — En attente de livraison (${b.reference})`,
              message: `Le véhicule ${veh ? `${veh.brand} ${veh.model} (${veh.registration})` : ''} et le chauffeur ${
                drv?.fullName || ''
              } (${drv?.phone || ''}) sont affectés à votre commande. La remise du véhicule sera certifiée dès validation du Code PIN #${
                b.startQrPinCode
              } ou du QR Code. Temps restant : ${evalInfo.remainingTimeFormatted}.`,
            };
            updatedLogs = [autoUndeliveredAlert, ...updatedLogs];
          }

          // Automatic 12h pre-end notification at 3-hour intervals (T-12h, T-9h, T-6h, T-3h)
          if (evalInfo.isWithin12hWindow && evalInfo.active3hSlot) {
            const alreadyNotifiedForSlot = updatedLogs.some(
              (a) =>
                a.type === 'END_COUNTDOWN_12H_INTERVAL_3H' &&
                a.intervalSlot === evalInfo.active3hSlot
            );
            if (!alreadyNotifiedForSlot) {
              const veh = vehicles.find((v) => v.id === b.vehicleId);
              const drv = drivers.find((d) => d.id === b.driverId);
              const autoSlotAlert: ClientRentalNotification = {
                id: `notif-auto-3h-${b.id}-${evalInfo.active3hSlot}`,
                timestampIso: new Date().toISOString(),
                type: 'END_COUNTDOWN_12H_INTERVAL_3H',
                intervalSlot: evalInfo.active3hSlot,
                remainingTimeLabel: evalInfo.remainingTimeFormatted,
                title: `Rappel automatique Fin de Location (${evalInfo.active3hSlot} · Écart 3h) — Reste ${evalInfo.remainingTimeFormatted}`,
                message: `Alerte automatique (fenêtre 12h avant la fin, écart de 3h) pour ${
                  b.reference
                } : Il vous reste ${evalInfo.remainingTimeFormatted} avec le véhicule ${
                  veh ? `${veh.brand} ${veh.model} (${veh.registration})` : ''
                } (Chauffeur : ${drv?.fullName || ''}).`,
              };
              updatedLogs = [autoSlotAlert, ...updatedLogs];
            }
          }

          if (nextApproachPct !== b.driverApproachProgressPct || updatedLogs !== existingLogs) {
            return {
              ...b,
              driverApproachProgressPct: nextApproachPct,
              clientAlertsLog: updatedLogs,
            };
          }

          return b;
        })
      );
    }, 3500);
    return () => clearInterval(timer);
  }, [vehicles, drivers]);

  const createBooking = useCallback(
    (input: CreateBookingInput): Booking => {
      const vehicle = vehicles.find((v) => v.id === input.vehicleId) || vehicles[0];
      const { driver } = resolveEffectiveDriver(vehicle, drivers);
      const pinCode = String(Math.floor(1000 + Math.random() * 9000));
      const beneficiaryVerifCode = input.isForThirdParty ? pinCode : undefined;
      const enrichedBeneficiary: BeneficiaryInfo | undefined =
        input.isForThirdParty && input.beneficiary
          ? {
              ...input.beneficiary,
              verificationCode: pinCode,
            }
          : input.beneficiary;
      const refNum = Math.floor(510 + Math.random() * 480);
      const reference = `CMD-2026-${refNum}`;

      const totalHours = Math.max(1, input.durationDays * 24);
      const thirdPartySecurityNotice =
        input.isForThirdParty && enrichedBeneficiary
          ? ` Commande pour un tiers (${enrichedBeneficiary.fullName}, CNI ${enrichedBeneficiary.cniNumber}) : Code de Vérification Anti-Usurpation #${pinCode} obligatoire au départ.`
          : '';

      const initialAlerts: ClientRentalNotification[] = [
        {
          id: `notif-alloc-${Date.now()}`,
          timestampIso: new Date().toISOString(),
          type: 'VEHICLE_NOT_DELIVERED',
          remainingTimeLabel: `${totalHours}h 00min (${input.durationDays}j)`,
          title: input.isForThirdParty
            ? `Véhicule & Chauffeur alloués (Bénéficiaire Tiers : ${enrichedBeneficiary?.fullName || 'Désigné'}) — Code de Vérification #${pinCode}`
            : 'Véhicule & Chauffeur alloués — Voiture non encore livrée au client',
          message: `${vehicle.brand} ${vehicle.model} (${vehicle.registration}) et le chauffeur ${driver.fullName} sont alloués à votre commande ${reference}.${thirdPartySecurityNotice} La voiture n’est pas encore livrée (en attente de remise / validation PIN #${pinCode}). Temps restant prévu avec la voiture : ${totalHours}h 00min. Rappels automatiques programmés 12h avant la fin par écart de 3h (-12h, -9h, -6h, -3h).`,
        },
      ];

      const newBooking: Booking = {
        id: `bkg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        reference,
        clientId: input.clientId,
        isForThirdParty: input.isForThirdParty,
        beneficiary: enrichedBeneficiary,
        beneficiaryVerificationCode: beneficiaryVerifCode,
        vehicleId: vehicle.id,
        driverId: driver.id,
        withDriver: input.withDriver,
        startDateIso: input.startDateIso,
        endDateIso: input.endDateIso,
        bufferEndIso: input.bufferEndIso,
        durationDays: input.durationDays,
        travelZone: input.travelZone,
        destinationCity: input.destinationCity,
        estimatedDistanceKm: input.travelZone === 'OUT_OF_TOWN' ? 220 : 45,
        pickupMode: input.pickupMode,
        pickupAddress: input.pickupAddress,
        pickupDistanceKm: input.pickupDistanceKm,
        startQrPinCode: pinCode,
        driverApproachProgressPct: 0,
        baseRentalFcfa: input.baseRentalFcfa,
        outOfTownSurchargeFcfa: input.outOfTownSurchargeFcfa,
        driverMissionFeeFcfa: input.driverMissionFeeFcfa,
        pickupApproachFeeFcfa: input.pickupApproachFeeFcfa,
        totalPriceFcfa: input.totalPriceFcfa,
        paidAmountFcfa: input.paidAmountFcfa,
        cautionFcfa: input.cautionFcfa,
        cautionStatus: 'BLOCKED',
        overtimeMinutes: 0,
        overtimeFeeFcfa: 0,
        paymentChannel: input.paymentChannel,
        status: 'CONFIRMED',
        packName: input.packName,
        purchaseOrderRef: input.purchaseOrderRef,
        clientAlertsLog: initialAlerts,
        createdAtIso: new Date().toISOString(),
        checkInCondition: 'Contrôle départ validé · Plein 8/8 · Buffer 1h30 réservé',
      };

      setBookings((prev) => [newBooking, ...prev]);

      // Mettre à jour l'état du chauffeur en ON_TRIP (Occupé) et du véhicule en ON_RENTAL
      if (input.withDriver && driver) {
        setDrivers((prev) =>
          prev.map((d) => (d.id === driver.id ? { ...d, status: 'ON_TRIP' } : d))
        );
      }

      setVehicles((prev) =>
        prev.map((v) => (v.id === vehicle.id ? { ...v, status: 'ON_RENTAL' } : v))
      );

      // Record payment transaction
      const newPay: PaymentTransaction = {
        id: `pay-${Date.now()}`,
        bookingId: newBooking.id,
        bookingReference: newBooking.reference,
        timestampIso: new Date().toISOString(),
        channel: input.paymentChannel,
        type: input.paidAmountFcfa < input.totalPriceFcfa ? 'ACOMPTE' : 'LOCATION',
        amountFcfa: input.paidAmountFcfa,
        webhookStatus: 'CONFIRMED_WEBHOOK',
        referenceCode: `${input.paymentChannel}-${Math.floor(100000 + Math.random() * 900000)}`,
      };
      setPayments((prev) => [newPay, ...prev]);

      pushToast(
        input.isForThirdParty && enrichedBeneficiary
          ? `Commande Tiers Confirmée (${reference}) — Code de Vérification #${pinCode}`
          : `Véhicule & Chauffeur alloués (${reference}) — Notification Client envoyée`,
        input.isForThirdParty && enrichedBeneficiary
          ? `Bénéficiaire : ${enrichedBeneficiary.fullName} (CNI ${enrichedBeneficiary.cniNumber}). Montrez ou transmettez le Code de Vérification #${pinCode} au chauffeur pour démarrer la course en toute sécurité.`
          : `${vehicle.brand} ${vehicle.model} + Chauffeur ${driver.fullName} alloués. Statut : Voiture non encore livrée (PIN #${pinCode}). Rappels fin de location activés (12h avant fin par écart de 3h).`,
        'success'
      );

      return newBooking;
    },
    [vehicles, drivers, pushToast]
  );

  const createB2BBatchBookings = useCallback(
    (inputs: CreateBookingInput[], poReference: string): Booking[] => {
      const created: Booking[] = [];
      inputs.forEach((item, idx) => {
        const vehicle = vehicles.find((v) => v.id === item.vehicleId) || vehicles[0];
        const { driver } = resolveEffectiveDriver(vehicle, drivers);
        const pinCode = String(Math.floor(1000 + Math.random() * 9000));
        const reference = `B2B-2026-${600 + idx}-${Math.floor(10 + Math.random() * 89)}`;

        const bkg: Booking = {
          id: `bkg-b2b-${Date.now()}-${idx}`,
          reference,
          clientId: item.clientId,
          vehicleId: vehicle.id,
          driverId: driver.id,
          withDriver: true,
          startDateIso: item.startDateIso,
          endDateIso: item.endDateIso,
          bufferEndIso: item.bufferEndIso,
          durationDays: item.durationDays,
          travelZone: item.travelZone,
          destinationCity: item.destinationCity,
          estimatedDistanceKm: item.travelZone === 'OUT_OF_TOWN' ? 280 : 60,
          pickupMode: item.pickupMode,
          pickupAddress: item.pickupAddress,
          pickupDistanceKm: item.pickupDistanceKm,
          startQrPinCode: pinCode,
          driverApproachProgressPct: 0,
          baseRentalFcfa: item.baseRentalFcfa,
          outOfTownSurchargeFcfa: item.outOfTownSurchargeFcfa,
          driverMissionFeeFcfa: item.driverMissionFeeFcfa,
          pickupApproachFeeFcfa: item.pickupApproachFeeFcfa,
          totalPriceFcfa: item.totalPriceFcfa,
          paidAmountFcfa: item.totalPriceFcfa,
          cautionFcfa: item.cautionFcfa,
          cautionStatus: 'BLOCKED',
          overtimeMinutes: 0,
          overtimeFeeFcfa: 0,
          paymentChannel: 'B2B_PO',
          purchaseOrderRef: poReference,
          status: 'CONFIRMED',
          createdAtIso: new Date().toISOString(),
          checkInCondition: `Flotte Corporate B2B · Bon de Commande ${poReference}`,
        };
        created.push(bkg);
      });

      setBookings((prev) => [...created, ...prev]);

      const bookedDriverIds = created.map((b) => b.driverId);
      const bookedVehicleIds = created.map((b) => b.vehicleId);

      setDrivers((prev) =>
        prev.map((d) => (bookedDriverIds.includes(d.id) ? { ...d, status: 'ON_TRIP' } : d))
      );
      setVehicles((prev) =>
        prev.map((v) => (bookedVehicleIds.includes(v.id) ? { ...v, status: 'ON_RENTAL' } : v))
      );

      pushToast(
        `Lot B2B Corporate validé (${created.length} véhicules)`,
        `Bon de Commande ${poReference} enregistré. Chauffeurs et véhicules marqués Occupés / En mission.`,
        'success'
      );
      return created;
    },
    [vehicles, drivers, pushToast]
  );

  const cancelBooking = useCallback(
    (
      bookingId: string,
      reason?: string,
      rescheduledDates?: { startDateIso: string; endDateIso?: string },
      forceAfter15MinNoShow?: boolean
    ) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;

      const finalReason = reason?.trim() || 'Motif non précisé';
      const hasRescheduledDate = Boolean(rescheduledDates?.startDateIso);
      const formattedNewStart = hasRescheduledDate
        ? new Date(rescheduledDates!.startDateIso).toLocaleString('fr-FR', {
            dateStyle: 'short',
            timeStyle: 'short',
          })
        : null;

      const nowIso = forceAfter15MinNoShow
        ? new Date(new Date(target.createdAtIso).getTime() + 20 * 60 * 1000).toISOString()
        : new Date().toISOString();

      const refundCalc = calculateCancellationRefund(
        target.createdAtIso,
        nowIso,
        target.paidAmountFcfa,
        target.cautionFcfa,
        target.startDateIso
      );

      const isOrderRefunded = refundCalc.within15MinWindow && !forceAfter15MinNoShow;
      const orderRefundAmount = isOrderRefunded ? refundCalc.rentalRefundFcfa : 0;

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                status: 'CANCELLED',
                cautionStatus: 'REFUNDED',
                cancellationReason: finalReason,
                cancelledAtIso: new Date().toISOString(),
                orderRefundedFcfa: orderRefundAmount,
                nonRefundableOrderRetained: !isOrderRefunded,
                rescheduledStartDateIso: rescheduledDates?.startDateIso,
                rescheduledEndDateIso: rescheduledDates?.endDateIso,
                checkOutCondition: isOrderRefunded
                  ? `Motif : ${finalReason}${
                      formattedNewStart ? ` · Nouvelle date répertoriée : ${formattedNewStart}` : ''
                    } · Annulée dans le délai de 15 minutes · Argent de la commande remboursé à 100% : ${orderRefundAmount.toLocaleString('fr-FR')} FCFA`
                  : `Motif : ${finalReason}${
                      formattedNewStart ? ` · Nouvelle date répertoriée : ${formattedNewStart}` : ''
                    } · Délai de 15 minutes dépassé : Argent de la commande NON remboursé (0 FCFA remboursé — ${target.paidAmountFcfa.toLocaleString('fr-FR')} FCFA conservés, même si le client ne vient pas)`,
              }
            : b
        )
      );

      // Libérer le chauffeur et le véhicule
      setDrivers((prev) =>
        prev.map((d) => (d.id === target.driverId && d.status === 'ON_TRIP' ? { ...d, status: 'ACTIVE' } : d))
      );
      setVehicles((prev) =>
        prev.map((v) => (v.id === target.vehicleId && v.status === 'ON_RENTAL' ? { ...v, status: 'AVAILABLE' } : v))
      );

      if (isOrderRefunded && orderRefundAmount > 0) {
        const refundTx: PaymentTransaction = {
          id: `pay-ref-${Date.now()}`,
          bookingId: target.id,
          bookingReference: target.reference,
          timestampIso: new Date().toISOString(),
          channel: target.paymentChannel,
          type: 'REMBOURSEMENT',
          amountFcfa: orderRefundAmount,
          webhookStatus: 'REFUNDED',
          referenceCode: `REFUND-15MIN-${target.reference}`,
        };
        setPayments((prev) => [refundTx, ...prev]);
      }

      pushToast(
        isOrderRefunded
          ? `Commande ${target.reference} annulée dans les 15 min — Remboursée à 100%`
          : `Commande ${target.reference} annulée hors délai (> 15 min) — 0 FCFA remboursé`,
        isOrderRefunded
          ? `Motif : « ${finalReason} »${
              formattedNewStart ? ` (Nouvelle date : ${formattedNewStart})` : ''
            }. Annulation effectuée dans les 15 minutes : l’argent de la commande (${orderRefundAmount.toLocaleString('fr-FR')} FCFA) est intégralement remboursé.`
          : `Motif : « ${finalReason} »${
              formattedNewStart ? ` (Nouvelle date : ${formattedNewStart})` : ''
            }. Les 15 minutes d’annulation étant écoulées, l’argent de la commande (${target.paidAmountFcfa.toLocaleString('fr-FR')} FCFA) n’est PAS remboursé (0 FCFA), même si le client ne vient pas.`,
        isOrderRefunded ? 'success' : 'warning'
      );
    },
    [bookings, pushToast]
  );

  const reportClientNoShow = useCallback(
    (bookingId: string) => {
      cancelBooking(
        bookingId,
        'Non-présentation du client (No-Show après 15 minutes) — Argent de la commande non remboursé',
        undefined,
        true
      );
    },
    [cancelBooking]
  );

  const rescheduleBooking = useCallback(
    (bookingId: string, newStartDateIso: string, newEndDateIso: string, reason?: string) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;

      const timeline = calculateBookingTimeline(newStartDateIso, newEndDateIso);
      const formattedStart = new Date(newStartDateIso).toLocaleString('fr-FR', {
        dateStyle: 'short',
        timeStyle: 'short',
      });

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                startDateIso: newStartDateIso,
                endDateIso: newEndDateIso,
                bufferEndIso: timeline.bufferEndIso,
                durationDays: timeline.durationDays,
                rescheduledStartDateIso: newStartDateIso,
                rescheduledEndDateIso: newEndDateIso,
                checkInCondition: `${b.checkInCondition} · Reporté au ${formattedStart} (${
                  reason || 'Changement de programme'
                })`,
              }
            : b
        )
      );

      pushToast(
        `Commande ${target.reference} reprogrammée`,
        `Nouvelle date enregistrée : départ le ${formattedStart} (${timeline.durationDays} j) suite au changement de programme.`,
        'success'
      );
    },
    [bookings, pushToast]
  );

  const reorderBooking = useCallback(
    (pastBookingId: string): Booking | null => {
      const source = bookings.find((b) => b.id === pastBookingId);
      if (!source) return null;

      const startIso = source.rescheduledStartDateIso || '2026-11-08T08:00:00.000Z';
      const defaultEndMs =
        new Date(startIso).getTime() + Math.max(1, source.durationDays) * 24 * 3600 * 1000;
      const endIso = source.rescheduledEndDateIso || new Date(defaultEndMs).toISOString();
      const timeline = calculateBookingTimeline(startIso, endIso);

      const newBooking = createBooking({
        clientId: source.clientId,
        isForThirdParty: source.isForThirdParty,
        beneficiary: source.beneficiary,
        vehicleId: source.vehicleId,
        withDriver: source.withDriver,
        startDateIso: startIso,
        endDateIso: endIso,
        bufferEndIso: timeline.bufferEndIso,
        durationDays: timeline.durationDays,
        travelZone: source.travelZone,
        destinationCity: source.destinationCity,
        pickupMode: source.pickupMode,
        pickupAddress: source.pickupAddress,
        pickupDistanceKm: source.pickupDistanceKm,
        baseRentalFcfa: source.baseRentalFcfa,
        outOfTownSurchargeFcfa: source.outOfTownSurchargeFcfa,
        driverMissionFeeFcfa: source.driverMissionFeeFcfa,
        pickupApproachFeeFcfa: source.pickupApproachFeeFcfa,
        totalPriceFcfa: source.totalPriceFcfa,
        paidAmountFcfa: source.totalPriceFcfa,
        cautionFcfa: source.cautionFcfa,
        paymentChannel: source.paymentChannel,
      });

      return newBooking;
    },
    [bookings, createBooking]
  );

  const triggerDriverEnRoute = useCallback(
    (bookingId: string) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                status: 'DRIVER_EN_ROUTE',
                driverEnRouteAt: new Date().toISOString(),
                driverApproachProgressPct: Math.max(25, b.driverApproachProgressPct || 25),
              }
            : b
        )
      );

      pushToast(
        'Chauffeur en route (Suivi Live Map activé)',
        `Le véhicule pour ${target.reference} est en approche GPS vers le point de rencontre.`,
        'info'
      );
    },
    [bookings, pushToast]
  );

  const advanceDriverApproach = useCallback((bookingId: string) => {
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: b.status === 'CONFIRMED' ? 'DRIVER_EN_ROUTE' : b.status,
              driverApproachProgressPct: Math.min(100, (b.driverApproachProgressPct || 20) + 25),
            }
          : b
      )
    );
  }, []);

  const validateDepartureWithPinOrQr = useCallback(
    (bookingId: string, enteredPin: string, viaQrScan = false): boolean => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return false;

      const verifResult = verifyPassengerDepartureCode(target, enteredPin, viaQrScan);

      if (!verifResult.isValid) {
        pushToast(
          target.isForThirdParty
            ? 'Code de Vérification Bénéficiaire Invalide (Anti-Usurpation)'
            : 'Code PIN invalide',
          verifResult.message,
          'critical'
        );
        return false;
      }

      const nowIso = new Date().toISOString();
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                status: 'IN_PROGRESS',
                departureCertifiedAt: nowIso,
                driverApproachProgressPct: 100,
              }
            : b
        )
      );

      setVehicles((prev) =>
        prev.map((v) => (v.id === target.vehicleId ? { ...v, status: 'ON_RENTAL' } : v))
      );

      pushToast(
        target.isForThirdParty && target.beneficiary
          ? `Départ Tiers Certifié (${viaQrScan ? 'QR Code' : `Code #${verifResult.expectedCode}`})`
          : `Départ certifié (${viaQrScan ? 'Scan QR Code' : `PIN #${target.startQrPinCode}`})`,
        verifResult.message,
        'success'
      );
      return true;
    },
    [bookings, pushToast]
  );

  const notifyClientVehicleNotDelivered = useCallback(
    (bookingId: string) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;
      const veh = vehicles.find((v) => v.id === target.vehicleId);
      const drv = drivers.find((d) => d.id === target.driverId);
      const evalInfo = evaluateRentalDeliveryAndEndNotifications(target);

      const newAlert: ClientRentalNotification = {
        id: `notif-undeliv-${Date.now()}`,
        timestampIso: new Date().toISOString(),
        type: 'VEHICLE_NOT_DELIVERED',
        remainingTimeLabel: evalInfo.remainingTimeFormatted,
        title: `Notification Client : Voiture allouée non encore livrée (${target.reference})`,
        message: `Le véhicule ${veh ? `${veh.brand} ${veh.model} (${veh.registration})` : ''} et le chauffeur ${
          drv?.fullName || ''
        } (${drv?.phone || ''}) sont alloués à votre commande, mais la voiture n’est pas encore livrée (validation PIN #${
          target.startQrPinCode
        } en attente). Temps restant avec la voiture : ${evalInfo.remainingTimeFormatted}.`,
      };

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                clientAlertsLog: [newAlert, ...(b.clientAlertsLog || [])],
              }
            : b
        )
      );

      pushToast(
        `Alerte Client envoyée : Voiture non livrée (${target.reference})`,
        `${newAlert.message}`,
        'warning'
      );
    },
    [bookings, vehicles, drivers, pushToast]
  );

  const triggerEndCountdown3hNotification = useCallback(
    (bookingId: string, simulatedHoursRemaining?: number) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;
      const veh = vehicles.find((v) => v.id === target.vehicleId);
      const drv = drivers.find((d) => d.id === target.driverId);

      const updatedBooking: Booking =
        typeof simulatedHoursRemaining === 'number'
          ? { ...target, simulatedRemainingHoursOverride: simulatedHoursRemaining }
          : target;

      const evalInfo = evaluateRentalDeliveryAndEndNotifications(updatedBooking);
      const slotLabel = evalInfo.active3hSlot || 'T-12h';

      const newAlert: ClientRentalNotification = {
        id: `notif-3h-${Date.now()}`,
        timestampIso: new Date().toISOString(),
        type: 'END_COUNTDOWN_12H_INTERVAL_3H',
        intervalSlot: slotLabel,
        remainingTimeLabel: evalInfo.remainingTimeFormatted,
        title: `Rappel Fin de Location (${slotLabel} · Écart de 3h) — Temps restant : ${evalInfo.remainingTimeFormatted}`,
        message: `Notification automatique (fenêtre 12h avant la fin, écart de 3h) pour ${target.reference} : Il vous reste ${
          evalInfo.remainingTimeFormatted
        } avec la voiture ${veh ? `${veh.brand} ${veh.model} (${veh.registration})` : ''} (Chauffeur : ${
          drv?.fullName || ''
        }). ${
          !evalInfo.isDelivered
            ? 'Attention : La voiture est allouée mais non encore livrée au client.'
            : 'Véhicule actuellement en cours d’utilisation par le client.'
        }`,
      };

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                simulatedRemainingHoursOverride:
                  typeof simulatedHoursRemaining === 'number'
                    ? simulatedHoursRemaining
                    : b.simulatedRemainingHoursOverride,
                clientAlertsLog: [newAlert, ...(b.clientAlertsLog || [])],
              }
            : b
        )
      );

      pushToast(
        `Notification Client (${slotLabel} · Écart 3h) — Reste ${evalInfo.remainingTimeFormatted}`,
        `Il reste ${evalInfo.remainingTimeFormatted} avec la voiture ${
          veh ? `${veh.brand} ${veh.model}` : ''
        } (${target.reference}).`,
        'info'
      );
    },
    [bookings, vehicles, drivers, pushToast]
  );

  const declareDriverSickLeave = useCallback(
    (driverId: string, reason = 'Maladie / Urgence médicale') => {
      const drv = drivers.find((d) => d.id === driverId);
      if (!drv) return;

      const cleanReason = reason.trim() || 'Empêchement valide déclaré';

      setDrivers((prev) =>
        prev.map((d) =>
          d.id === driverId
            ? {
                ...d,
                status: 'SICK_LEAVE',
                unavailabilityReason: cleanReason,
              }
            : d
        )
      );

      pushToast(
        `Empêchement Chauffeur Déclaré : ${drv.fullName}`,
        `Motif : « ${cleanReason} ». Le chauffeur est suspendu de course jusqu'à sa reprise de service. Affectez un suppléant comme Titulaire Temporaire.`,
        'warning'
      );
    },
    [drivers, pushToast]
  );

  const restoreDriverActive = useCallback(
    (driverId: string) => {
      const result = restoreTitularDriverFromImpediment({
        drivers,
        vehicles,
        bookings,
        driverId,
      });

      if (!result.restoredDriver) return;

      setDrivers(result.drivers);
      setVehicles(result.vehicles);
      setBookings(result.bookings);

      const backupLabel = result.releasedBackupDriver
        ? ` Le suppléant ${result.releasedBackupDriver.fullName} (Titulaire Temporaire) retourne dans le Pool de Réserve.`
        : '';

      pushToast(
        `Reprise de Service Confirmée : ${result.restoredDriver.fullName}`,
        `${result.restoredDriver.fullName} est de nouveau ACTIF, habilité aux courses et reprend son poste de Chauffeur Titulaire${
          result.vehicle ? ` sur ${result.vehicle.brand} ${result.vehicle.model}` : ''
        }.${backupLabel}`,
        'success'
      );
    },
    [drivers, vehicles, bookings, pushToast]
  );

  const performExpressSickReplacement = useCallback(
    (bookingOrVehicleId: string, explicitBackupDriverId?: string, customReason?: string) => {
      const result = applyTemporaryBackupReplacement({
        drivers,
        vehicles,
        bookings,
        bookingOrVehicleOrDriverId: bookingOrVehicleId,
        explicitBackupDriverId,
        impedimentReason: customReason,
      });

      const { oldDriver, chosenBackup, vehicle, matchingBooking } = result;
      if (!vehicle || !chosenBackup) return;

      setDrivers(result.drivers);
      setVehicles(result.vehicles);
      setBookings(result.bookings);

      const resolvedReason =
        customReason?.trim() ||
        oldDriver?.unavailabilityReason ||
        'Empêchement valide déclaré — Continuité 100%';

      const annexCode = `ANX-RH-${Math.floor(1000 + Math.random() * 9000)}`;
      const swapRec: IncidentSwapRecord = {
        id: `swap-rh-${Date.now()}`,
        timestampIso: new Date().toISOString(),
        bookingId: matchingBooking?.id || 'FLOTTE-DIRECT',
        bookingReference: matchingBooking?.reference || vehicle.registration,
        swapType: 'SICK_DRIVER_REPLACEMENT',
        previousEntityLabel: oldDriver ? oldDriver.fullName : 'Chauffeur Titulaire',
        newEntityLabel: `${chosenBackup.fullName} (Titulaire Temporaire)`,
        reason: `${resolvedReason} — Suppléant nommé Titulaire Temporaire jusqu'au retour du titulaire`,
        digitalAnnexCode: annexCode,
      };
      setIncidentSwaps((prev) => [swapRec, ...prev]);

      pushToast(
        'Suppléant Affecté comme Titulaire Temporaire',
        `${chosenBackup.fullName} devient Titulaire Temporaire sur ${vehicle.brand} ${vehicle.model} jusqu'au retour de ${
          oldDriver?.fullName || 'son titulaire'
        }. La course n'est plus disponible chez ${
          oldDriver?.fullName || 'le titulaire empêché'
        } jusqu'à sa reprise de service.`,
        'success'
      );
    },
    [bookings, vehicles, drivers, pushToast]
  );

  const performVehicleBreakdownSwap = useCallback(
    (
      bookingId: string,
      replacementVehicleId: string,
      reason = 'Incident mécanique — Continuité sans rupture de contrat ni caution'
    ) => {
      const targetBooking = bookings.find((b) => b.id === bookingId);
      const oldVehicle = vehicles.find((v) => v.id === targetBooking?.vehicleId);
      const newVehicle = vehicles.find((v) => v.id === replacementVehicleId);
      if (!targetBooking || !oldVehicle || !newVehicle) return;

      const annexCode = `ANX-SWAP-${Math.floor(1000 + Math.random() * 9000)}`;

      setVehicles((prev) =>
        prev.map((v) => {
          if (v.id === oldVehicle.id) return { ...v, status: 'BREAKDOWN' };
          if (v.id === newVehicle.id) return { ...v, status: 'ON_RENTAL' };
          return v;
        })
      );

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                originalVehicleId: b.originalVehicleId || oldVehicle.id,
                vehicleId: newVehicle.id,
                swapAnnexRef: annexCode,
                checkInCondition: `${b.checkInCondition} · [VEHICLE SWAP ${annexCode} : ${oldVehicle.brand} ${oldVehicle.model} -> ${newVehicle.brand} ${newVehicle.model} (Contrat & Caution conservés)]`,
              }
            : b
        )
      );

      const swapRec: IncidentSwapRecord = {
        id: `swap-veh-${Date.now()}`,
        timestampIso: new Date().toISOString(),
        bookingId: targetBooking.id,
        bookingReference: targetBooking.reference,
        swapType: 'VEHICLE_BREAKDOWN_SWAP',
        previousEntityLabel: `${oldVehicle.brand} ${oldVehicle.model} (${oldVehicle.registration})`,
        newEntityLabel: `${newVehicle.brand} ${newVehicle.model} (${newVehicle.registration})`,
        reason,
        digitalAnnexCode: annexCode,
      };
      setIncidentSwaps((prev) => [swapRec, ...prev]);

      pushToast(
        `Protocole Vehicle Swap exécuté (${annexCode})`,
        `Commande ${targetBooking.reference} transférée sur ${newVehicle.brand} ${newVehicle.model} (${newVehicle.registration}) sans perte de contrat ni caution.`,
        'success'
      );
    },
    [bookings, vehicles, pushToast]
  );

  const addVehicle = useCallback(
    (vehicleData: {
      registration: string;
      brand: string;
      model: string;
      year: number;
      category: VehicleCategory;
      seats: number;
      transmission: 'Automatique' | 'Manuelle 4x4' | 'Manuelle';
      fuel: 'Essence' | 'Diesel';
      primaryDriverId?: string;
      cityRateFcfa: number;
      outOfTownRateFcfa: number;
      cautionFcfa: number;
      allowWithoutDriver: boolean;
      requiresLicenseD: boolean;
      promoteDriverToTitular?: boolean;
      imageUrl?: string;
    }): Vehicle => {
      const newVehicleId = `veh-${Date.now()}`;
      const gpsTrackerId = `GPS-CAD-${Math.floor(100 + Math.random() * 900)}`;

      // Si un chauffeur titulaire est spécifié ou s'il y a un suppléant/titulaire libre
      let primaryDriver = vehicleData.primaryDriverId
        ? drivers.find((d) => d.id === vehicleData.primaryDriverId)
        : drivers.find((d) => d.driverType === 'BACKUP_SURPLUS' && d.status === 'ACTIVE');

      if (!primaryDriver && drivers.length > 0) {
        primaryDriver = drivers[0];
      }

      const newVehicle: Vehicle = {
        id: newVehicleId,
        registration: vehicleData.registration.toUpperCase().trim(),
        brand: vehicleData.brand.trim(),
        model: vehicleData.model.trim(),
        year: vehicleData.year,
        category: vehicleData.category,
        seats: vehicleData.seats,
        transmission: vehicleData.transmission,
        fuel: vehicleData.fuel,
        primaryDriverId: primaryDriver ? primaryDriver.id : 'drv-tit-1',
        gpsTrackerId,
        cityRateFcfa: vehicleData.cityRateFcfa,
        outOfTownRateFcfa: vehicleData.outOfTownRateFcfa,
        cautionFcfa: vehicleData.cautionFcfa,
        allowWithoutDriver: vehicleData.allowWithoutDriver,
        requiresLicenseD: vehicleData.requiresLicenseD,
        status: 'AVAILABLE',
        currentGps: {
          lat: 4.0511 + (Math.random() - 0.5) * 0.02,
          lng: 9.7679 + (Math.random() - 0.5) * 0.02,
          locationLabel: 'Garage Central cadja auto SARL (Bonanjo)',
          isOutsideCityGeofence: false,
          speedKmh: 0,
        },
        historicalGrossRevenueFcfa: 0,
        imageUrl: vehicleData.imageUrl?.trim() || undefined,
      };

      setVehicles((prev) => [newVehicle, ...prev]);

      // Mettre à jour l'assignation du chauffeur si spécifié
      if (primaryDriver) {
        setDrivers((prev) =>
          prev.map((d) =>
            d.id === primaryDriver!.id
              ? {
                  ...d,
                  assignedVehicleId: newVehicleId,
                  driverType: vehicleData.promoteDriverToTitular ? 'TITULAR' : d.driverType,
                }
              : d
          )
        );
      }

      pushToast(
        'Nouveau Véhicule Enregistré au Garage',
        `${newVehicle.brand} ${newVehicle.model} (${newVehicle.registration}) ajouté à la flotte avec photo et balise ${gpsTrackerId}. Chauffeur titulaire : ${primaryDriver?.fullName || 'Non assigné'}.`,
        'success'
      );

      return newVehicle;
    },
    [drivers, pushToast]
  );

  const updateVehiclePhoto = useCallback(
    (vehicleId: string, imageUrl: string) => {
      const target = vehicles.find((v) => v.id === vehicleId);
      setVehicles((prev) =>
        prev.map((v) => (v.id === vehicleId ? { ...v, imageUrl } : v))
      );
      if (target) {
        pushToast(
          `Photo du véhicule mise à jour`,
          `La nouvelle photo de ${target.brand} ${target.model} (${target.registration}) est synchronisée sur le catalogue et l'Espace Client.`,
          'success'
        );
      }
    },
    [vehicles, pushToast]
  );

  const deleteVehicle = useCallback(
    (vehicleId: string): { success: boolean; message: string } => {
      const target = vehicles.find((v) => v.id === vehicleId);
      if (!target) return { success: false, message: 'Véhicule introuvable.' };

      // Règle d'or : Quand un véhicule est en cours d'utilisation, la seule opération permise est le swap panne d'urgence
      if (target.status === 'ON_RENTAL') {
        const msg = `Suppression impossible : le véhicule ${target.brand} ${target.model} (${target.registration}) est actuellement EN COURS D'UTILISATION (Location active). La seule opération permise sur ce véhicule est le Vehicle Swap d'urgence en cas de panne en route.`;
        pushToast('Opération Verrouillée', msg, 'critical');
        return { success: false, message: msg };
      }

      // Vérifier si le véhicule a une réservation confirmée ou en cours
      const hasActiveBooking = bookings.some(
        (b) =>
          b.vehicleId === vehicleId &&
          ['CONFIRMED', 'DRIVER_EN_ROUTE', 'IN_PROGRESS'].includes(b.status)
      );
      if (hasActiveBooking) {
        const msg = `Suppression impossible : le véhicule ${target.brand} ${target.model} a une course planifiée ou active. Annulez ou transférez d'abord la course.`;
        pushToast('Opération Verrouillée', msg, 'critical');
        return { success: false, message: msg };
      }

      setVehicles((prev) => prev.filter((v) => v.id !== vehicleId));
      setDrivers((prev) =>
        prev.map((d) =>
          d.assignedVehicleId === vehicleId ? { ...d, assignedVehicleId: undefined } : d
        )
      );

      pushToast(
        'Véhicule Retiré du Garage',
        `Le véhicule ${target.brand} ${target.model} (${target.registration}) a été définitivement retiré de la flotte.`,
        'info'
      );
      return { success: true, message: 'Véhicule supprimé avec succès.' };
    },
    [vehicles, bookings, pushToast]
  );

  const deleteDriver = useCallback(
    (driverId: string): { success: boolean; message: string } => {
      const target = drivers.find((d) => d.id === driverId);
      if (!target) return { success: false, message: 'Chauffeur introuvable.' };

      if (target.status === 'ON_TRIP') {
        const msg = `Suppression impossible : ${target.fullName} est actuellement EN MISSION sur une course active.`;
        pushToast('Opération Verrouillée', msg, 'critical');
        return { success: false, message: msg };
      }

      const hasActiveBooking = bookings.some(
        (b) =>
          b.driverId === driverId &&
          ['CONFIRMED', 'DRIVER_EN_ROUTE', 'IN_PROGRESS'].includes(b.status)
      );
      if (hasActiveBooking) {
        const msg = `Suppression impossible : ${target.fullName} a une course planifiée. Réaffectez d'abord la course.`;
        pushToast('Opération Verrouillée', msg, 'critical');
        return { success: false, message: msg };
      }

      setDrivers((prev) => prev.filter((d) => d.id !== driverId));
      setVehicles((prev) =>
        prev.map((v) => (v.primaryDriverId === driverId ? { ...v, primaryDriverId: '' } : v))
      );

      pushToast(
        'Chauffeur Retiré de l’Effectif',
        `${target.fullName} a été supprimé de la base chauffeurs cadja auto SARL.`,
        'info'
      );
      return { success: true, message: 'Chauffeur supprimé avec succès.' };
    },
    [drivers, bookings, pushToast]
  );

  const reassignDriverToVehicle = useCallback(
    (
      driverId: string,
      targetVehicleId: string,
      setAsTitular = true
    ): { success: boolean; message: string } => {
      const driver = drivers.find((d) => d.id === driverId);
      const targetVehicle = vehicles.find((v) => v.id === targetVehicleId);
      if (!driver || !targetVehicle) return { success: false, message: 'Chauffeur ou véhicule introuvable.' };

      if (driver.status === 'ON_TRIP') {
        const msg = `Réaffectation impossible : ${driver.fullName} est actuellement en mission sur une course en cours.`;
        pushToast('Opération Verrouillée', msg, 'critical');
        return { success: false, message: msg };
      }

      if (targetVehicle.status === 'ON_RENTAL') {
        const msg = `Réaffectation impossible : le véhicule ${targetVehicle.brand} ${targetVehicle.model} est en cours d'utilisation. Seul le swap d'urgence est permis.`;
        pushToast('Opération Verrouillée', msg, 'critical');
        return { success: false, message: msg };
      }

      if (targetVehicle.requiresLicenseD && driver.licenseCategory !== 'D') {
        const msg = `Règle Métier V5.0 : ${targetVehicle.brand} ${targetVehicle.model} (Catégorie CAR) exige EXCLUSIVEMENT un chauffeur titulaire du Permis D. ${driver.fullName} possède un Permis ${driver.licenseCategory}.`;
        pushToast('Permis D Obligatoire', msg, 'warning');
        return { success: false, message: msg };
      }

      const previousVehicleId = driver.assignedVehicleId;
      const displacedTitularId = targetVehicle.primaryDriverId;

      setVehicles((prev) =>
        prev.map((v) => {
          if (v.id === targetVehicleId) {
            return setAsTitular
              ? { ...v, primaryDriverId: driverId, backupDriverOverrideId: undefined }
              : { ...v, backupDriverOverrideId: driverId };
          }
          if (v.id === previousVehicleId && previousVehicleId !== targetVehicleId) {
            return { ...v, primaryDriverId: '' };
          }
          return v;
        })
      );

      setDrivers((prev) =>
        prev.map((d) => {
          if (d.id === driverId) {
            return {
              ...d,
              assignedVehicleId: setAsTitular ? targetVehicleId : undefined,
              driverType: setAsTitular ? 'TITULAR' : 'BACKUP_SURPLUS',
            };
          }
          if (
            setAsTitular &&
            displacedTitularId &&
            d.id === displacedTitularId &&
            d.id !== driverId
          ) {
            return {
              ...d,
              assignedVehicleId: undefined,
              driverType: 'BACKUP_SURPLUS',
            };
          }
          return d;
        })
      );

      pushToast(
        'Réaffectation Chauffeur Effectuée',
        `${driver.fullName} est désormais assigné au véhicule ${targetVehicle.brand} ${targetVehicle.model} (${targetVehicle.registration}) en tant que ${setAsTitular ? 'Titulaire' : 'Suppléant en renfort'}.`,
        'success'
      );
      return { success: true, message: 'Réaffectation réussie.' };
    },
    [drivers, vehicles, pushToast]
  );

  const applyDriverAbsencePenalty = useCallback(
    (
      driverId: string,
      penaltyFcfa = 15000,
      reason = 'Empêchement non signalé / Absence injustifiée constatée avant prise de service'
    ): { success: boolean; message: string } => {
      const driver = drivers.find((d) => d.id === driverId);
      if (!driver) return { success: false, message: 'Chauffeur introuvable.' };

      const penaltyRecord: DriverPenalty = {
        id: `pen-${Date.now()}`,
        dateIso: new Date().toISOString(),
        reason,
        penaltyFcfa,
        unreportedAbsence: true,
        scoreImpact: 0.4,
      };

      setDrivers((prev) =>
        prev.map((d) =>
          d.id === driverId
            ? {
                ...d,
                status: 'SICK_LEAVE',
                rating: Math.max(1.0, Number((d.rating - 0.4).toFixed(2))),
                penalties: [...(d.penalties || []), penaltyRecord],
              }
            : d
        )
      );

      // Si le chauffeur a un véhicule attitré, activer immédiatement la bascule suppléant
      if (driver.assignedVehicleId) {
        performExpressSickReplacement(driver.assignedVehicleId);
      }

      pushToast(
        `Pénalité Disciplinaire : ${driver.fullName}`,
        `Retenue financière de ${formatFcfa(penaltyFcfa)} · Malus note (-0.4★) pour absence non signalée. Continuité 100% assurée via le Pool Suppléant.`,
        'critical'
      );

      return {
        success: true,
        message: `Pénalité de ${formatFcfa(penaltyFcfa)} et malus appliqués à ${driver.fullName}. Suppléant dépêché.`,
      };
    },
    [drivers, performExpressSickReplacement, pushToast]
  );

  const recruitDriver = useCallback(
    (driverData: {
      fullName: string;
      phone: string;
      driverType: DriverType;
      licenseCategory: LicenseCategory;
      offRoadCertified: boolean;
      experienceYears: number;
      assignedVehicleId?: string;
      photoUrl?: string;
      vehicleConflictResolution?: 'REPLACE_VEHICLE_DRIVER' | 'KEEP_AND_SELECT_OTHER' | 'ADD_AS_BACKUP';
    }): Driver => {
      const newDriverId = `drv-${Date.now()}`;
      const initials =
        driverData.fullName
          .split(' ')
          .map((n) => n[0])
          .filter(Boolean)
          .slice(0, 2)
          .join('')
          .toUpperCase() || 'CH';

      const targetVehicle = driverData.assignedVehicleId
        ? vehicles.find((v) => v.id === driverData.assignedVehicleId)
        : undefined;

      const existingTitularDriver = targetVehicle
        ? drivers.find(
            (d) =>
              d.id === targetVehicle.primaryDriverId ||
              (d.assignedVehicleId === targetVehicle.id && d.driverType === 'TITULAR')
          )
        : undefined;

      const resolution = driverData.vehicleConflictResolution || 'REPLACE_VEHICLE_DRIVER';

      // Determine final role and vehicle assignment based on conflict resolution
      let effectiveDriverType: DriverType = driverData.driverType;
      let effectiveAssignedVehicleId: string | undefined = driverData.assignedVehicleId;

      if (existingTitularDriver && resolution === 'ADD_AS_BACKUP') {
        effectiveDriverType = 'BACKUP_SURPLUS';
        effectiveAssignedVehicleId = undefined;
      } else if (existingTitularDriver && resolution === 'KEEP_AND_SELECT_OTHER') {
        effectiveAssignedVehicleId = undefined;
      } else if (effectiveDriverType === 'BACKUP_SURPLUS') {
        effectiveAssignedVehicleId = undefined;
      }

      const newDriver: Driver = {
        id: newDriverId,
        fullName: driverData.fullName.trim(),
        phone: driverData.phone.trim(),
        driverType: effectiveDriverType,
        licenseCategory: driverData.licenseCategory,
        offRoadCertified: driverData.offRoadCertified,
        status: 'ACTIVE',
        rating: 5.0,
        tripsCompleted: 0,
        assignedVehicleId: effectiveAssignedVehicleId,
        experienceYears: driverData.experienceYears,
        avatarInitials: initials,
        photoUrl: driverData.photoUrl?.trim() || undefined,
      };

      setDrivers((prev) => {
        const updatedPrev = prev.map((d) => {
          // If replacing the titular driver on the selected vehicle, move the old titular driver to the Backup Surplus Pool
          if (
            targetVehicle &&
            effectiveDriverType === 'TITULAR' &&
            effectiveAssignedVehicleId === targetVehicle.id &&
            existingTitularDriver &&
            d.id === existingTitularDriver.id
          ) {
            return {
              ...d,
              driverType: 'BACKUP_SURPLUS' as DriverType,
              assignedVehicleId: undefined,
            };
          }
          return d;
        });
        return [...updatedPrev, newDriver];
      });

      if (targetVehicle && effectiveDriverType === 'TITULAR' && effectiveAssignedVehicleId === targetVehicle.id) {
        setVehicles((prev) =>
          prev.map((v) =>
            v.id === targetVehicle.id
              ? { ...v, primaryDriverId: newDriverId }
              : v
          )
        );
      } else if (targetVehicle && existingTitularDriver && resolution === 'ADD_AS_BACKUP') {
        // Keep existing titular driver on the vehicle and register the new driver as backup override / pool reserve
        setVehicles((prev) =>
          prev.map((v) =>
            v.id === targetVehicle.id
              ? { ...v, backupDriverOverrideId: newDriverId }
              : v
          )
        );
      }

      if (targetVehicle && existingTitularDriver && effectiveDriverType === 'TITULAR' && effectiveAssignedVehicleId === targetVehicle.id) {
        pushToast(
          'Chauffeur Recruté & Remplacement Titulaire Effectué',
          `${newDriver.fullName} est désormais le Chauffeur Titulaire de ${targetVehicle.brand} ${targetVehicle.model} (${targetVehicle.registration}). L'ancien chauffeur ${existingTitularDriver.fullName} a été basculé dans le Pool Suppléant.`,
          'success'
        );
      } else if (targetVehicle && existingTitularDriver && resolution === 'ADD_AS_BACKUP') {
        pushToast(
          'Chauffeur Recruté comme Suppléant (Titulaire Conservé)',
          `${newDriver.fullName} a été ajouté comme Chauffeur Suppléant en renfort de ${targetVehicle.brand} ${targetVehicle.model}. ${existingTitularDriver.fullName} conserve son poste de Titulaire sur ce véhicule.`,
          'success'
        );
      } else if (targetVehicle && effectiveDriverType === 'TITULAR' && effectiveAssignedVehicleId === targetVehicle.id) {
        pushToast(
          'Nouveau Chauffeur Titulaire Assigné',
          `${newDriver.fullName} a rejoint cadja auto SARL comme Chauffeur Titulaire attitré du véhicule ${targetVehicle.brand} ${targetVehicle.model} (${targetVehicle.registration}).`,
          'success'
        );
      } else {
        pushToast(
          'Nouveau Chauffeur Recruté avec Succès',
          `${newDriver.fullName} (${effectiveDriverType === 'TITULAR' ? 'Titulaire' : 'Suppléant Pool'}) a rejoint l'équipe cadja auto SARL avec sa photo de profil officielle. Permis ${newDriver.licenseCategory} validé.`,
          'success'
        );
      }

      return newDriver;
    },
    [drivers, pushToast, vehicles]
  );

  const updateDriverPhoto = useCallback(
    (driverId: string, photoUrl: string) => {
      const target = drivers.find((d) => d.id === driverId);
      setDrivers((prev) =>
        prev.map((d) => (d.id === driverId ? { ...d, photoUrl } : d))
      );
      if (target) {
        pushToast(
          `Photo de profil chauffeur mise à jour`,
          `La photo de profil de ${target.fullName} a été mise à jour sur l'ensemble des interfaces.`,
          'success'
        );
      }
    },
    [drivers, pushToast]
  );

  const addVehicleExpense = useCallback(
    (params: {
      vehicleId: string;
      driverId?: string;
      type: ExpenseType;
      amountFcfa: number;
      description: string;
      receiptRef: string;
    }) => {
      const veh = vehicles.find((v) => v.id === params.vehicleId);
      const newExp: VehicleExpense = {
        id: `exp-${Date.now()}`,
        vehicleId: params.vehicleId,
        driverId: params.driverId,
        dateIso: new Date().toISOString(),
        type: params.type,
        amountFcfa: params.amountFcfa,
        description: params.description,
        receiptRef: params.receiptRef || `REC-${Math.floor(1000 + Math.random() * 9000)}`,
      };
      setExpenses((prev) => [newExp, ...prev]);
      pushToast(
        `Dépense Terrain imputée (${params.type})`,
        `${params.amountFcfa.toLocaleString('fr-FR')} FCFA ajoutés aux charges de ${veh?.brand || ''} ${veh?.model || ''}. Bénéfice net recalculé en direct.`,
        'info'
      );
    },
    [vehicles, pushToast]
  );

  const rateDriverFromClient = useCallback(
    (bookingId: string, rating: number, comment: string) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? { ...b, clientToDriverRating: rating, clientToDriverComment: comment }
            : b
        )
      );

      setDrivers((prev) =>
        prev.map((d) =>
          d.id === target.driverId
            ? {
                ...d,
                rating: Math.round(((d.rating * d.tripsCompleted + rating) / (d.tripsCompleted + 1)) * 100) / 100,
                tripsCompleted: d.tripsCompleted + 1,
              }
            : d
        )
      );

      pushToast(
        `Évaluation Chauffeur enregistrée (${rating}/5)`,
        `Merci ! Votre note a été transmise à la direction qualité cadja auto SARL.`,
        'success'
      );
    },
    [bookings, pushToast]
  );

  const rateClientFromDriver = useCallback(
    (bookingId: string, rating: number, comment: string) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? { ...b, driverToClientRating: rating, driverToClientComment: comment }
            : b
        )
      );

      setClients((prev) =>
        prev.map((c) => {
          if (c.id !== target.clientId) return c;
          const updatedScore = Math.round(((c.internalTrustScore + rating) / 2) * 10) / 10;
          const updatedIncidents = rating <= 2 ? c.incidentCount + 1 : c.incidentCount;
          return {
            ...c,
            internalTrustScore: updatedScore,
            incidentCount: updatedIncidents,
            internalDriverNotes: [`Note chauffeur (${rating}/5) : ${comment}`, ...c.internalDriverNotes],
          };
        })
      );

      pushToast(
        rating <= 2
          ? `Alerte Vigilance Client déclenchée (${rating}/5)`
          : `Notation interne Client enregistrée (${rating}/5)`,
        rating <= 2
          ? `Score de confiance abaissé. Le badge confidentiel « Client à Risque / Vigilance » est activé dans l'ERP Admin.`
          : `Évaluation interne archivée sur la fiche client.`,
        rating <= 2 ? 'warning' : 'success'
      );
    },
    [bookings, pushToast]
  );

  const updateBookingOvertime = useCallback(
    (bookingId: string, overtimeMinutes: number) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;
      const veh = vehicles.find((v) => v.id === target.vehicleId);
      const dailyRate =
        target.travelZone === 'OUT_OF_TOWN'
          ? veh?.outOfTownRateFcfa || 75000
          : veh?.cityRateFcfa || 60000;

      const calc = calculateOvertimePenalty(overtimeMinutes, dailyRate);
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? { ...b, overtimeMinutes, overtimeFeeFcfa: calc.penaltyFcfa }
            : b
        )
      );
    },
    [bookings, vehicles]
  );

  const sendOvertimePaymentLink = useCallback(
    (bookingId: string, channel: PaymentChannel) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId ? { ...b, overtimePaymentLinkSent: true, overtimePaid: true } : b
        )
      );

      const tx: PaymentTransaction = {
        id: `pay-ovt-${Date.now()}`,
        bookingId: target.id,
        bookingReference: target.reference,
        timestampIso: new Date().toISOString(),
        channel,
        type: 'PENALITE_RETARD',
        amountFcfa: target.overtimeFeeFcfa,
        webhookStatus: 'CONFIRMED_WEBHOOK',
        referenceCode: `OVT-${channel}-${Math.floor(1000 + Math.random() * 9000)}`,
      };
      setPayments((prev) => [tx, ...prev]);

      pushToast(
        `Lien de paiement dépassement encaissé (${channel})`,
        `Pénalité de retard de ${target.overtimeFeeFcfa.toLocaleString('fr-FR')} FCFA réglée pour ${target.reference}.`,
        'success'
      );
    },
    [bookings, pushToast]
  );

  const deductOvertimeFromCaution = useCallback(
    (bookingId: string) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                cautionStatus: 'PARTIAL_RETENTION',
                cautionRetainedFcfa: b.overtimeFeeFcfa,
                cautionRetentionReason: `Déduction pénalité de retard (${b.overtimeMinutes} min, au-delà des 45 min de tolérance)`,
                overtimePaid: true,
              }
            : b
        )
      );

      pushToast(
        `Retenue sur Caution appliquée (${target.reference})`,
        `${target.overtimeFeeFcfa.toLocaleString('fr-FR')} FCFA déduits directement de la caution bloquée.`,
        'warning'
      );
    },
    [bookings, pushToast]
  );

  const simulateGeofenceBreach = useCallback(
    (bookingId?: string) => {
      // Pick an active CITY booking or default to bkg-active-1
      const targetBooking =
        bookings.find((b) => b.id === bookingId) ||
        bookings.find((b) => b.travelZone === 'CITY' && b.status !== 'CANCELLED') ||
        bookings[0];

      if (!targetBooking) return;
      const veh = vehicles.find((v) => v.id === targetBooking.vehicleId) || vehicles[0];
      const drv = drivers.find((d) => d.id === targetBooking.driverId) || drivers[0];
      const cli = clients.find((c) => c.id === targetBooking.clientId) || clients[0];

      // Play subtle Web Audio API alarm beep if browser permits
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(660, ctx.currentTime);
          osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15);
          gain.gain.setValueAtTime(0.08, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.45);
        }
      } catch {
        // Ignore audio context restriction
      }

      setVehicles((prev) =>
        prev.map((v) =>
          v.id === veh.id
            ? {
                ...v,
                currentGps: {
                  lat: 3.812,
                  lng: 10.125,
                  locationLabel: 'Péage Edéa - Nationale N3 (HORS PÉRIMÈTRE URBAIN DOUALA)',
                  isOutsideCityGeofence: true,
                  speedKmh: 114,
                },
              }
            : v
        )
      );

      const newAlert: GeofenceAlert = {
        id: `geo-${Date.now()}`,
        timestampIso: new Date().toISOString(),
        vehicleId: veh.id,
        bookingId: targetBooking.id,
        bookingReference: targetBooking.reference,
        driverName: drv.fullName,
        clientName: cli.fullName,
        authorizedZone: 'CITY',
        detectedLocation: 'Péage Edéa — Axe Lourd Douala-Yaoundé (PK 62)',
        speedKmh: 114,
        resolved: false,
      };

      setGeofenceAlerts((prev) => [newAlert, ...prev]);

      pushToast(
        `ALERTE CRITIQUE GEOFENCING : Sortie de Zone Non Autorisée !`,
        `${veh.brand} ${veh.model} (${veh.registration}) loué en tarif "Ville Uniquement" (${targetBooking.reference}) a franchi la barrière GPS à 114 km/h vers Edéa.`,
        'critical'
      );
    },
    [bookings, vehicles, drivers, clients, pushToast]
  );

  const acknowledgeGeofenceAlert = useCallback((alertId: string) => {
    setGeofenceAlerts((prev) =>
      prev.map((a) => {
        if (a.id === alertId) {
          setVehicles((vPrev) =>
            vPrev.map((v) =>
              v.id === a.vehicleId
                ? {
                    ...v,
                    currentGps: {
                      ...v.currentGps,
                      locationLabel: 'Retour en zone urbaine Douala (Alerte acquittée)',
                      isOutsideCityGeofence: false,
                      speedKmh: 45,
                    },
                  }
                : v
            )
          );
          return { ...a, resolved: true };
        }
        return a;
      })
    );
  }, []);

  const sendChatMessage = useCallback(
    (text: string) => {
      if (!text.trim()) return;
      const nowStr = new Date().toTimeString().slice(0, 5);
      const userMsg: ChatMessage = {
        id: `chat-u-${Date.now()}`,
        sender: 'USER',
        senderName: 'Vous',
        text: text.trim(),
        timestamp: nowStr,
      };

      const lower = text.toLowerCase();
      let replyText = '';
      if (isHumanAgentConnected) {
        replyText =
          "Conseiller Support (Armel K.) : J'ai bien reçu votre demande. J'ai accès à votre dossier en direct : souhaitez-vous que j'applique la modification sur votre réservation ou que je vous envoie le lien de paiement Mobile Money ?";
      } else if (lower.includes('tarif') || lower.includes('prix') || lower.includes('combien')) {
        replyText =
          'Tarifs Officiels V5.0 : Tourisme dès 35 000 FCFA/j (Ville), SUV dès 75 000 FCFA/j, Pick-up 4x4 dès 65 000 FCFA/j, et Cars (15 à 30 pl. avec Chauffeur Permis D obligatoire) dès 95 000 FCFA/j. En Hors-Ville, les frais de mission chauffeur (15 000 FCFA/j) sont ajoutés automatiquement.';
      } else if (lower.includes('dispo') || lower.includes('chauffeur') || lower.includes('malade')) {
        replyText =
          'Continuité garantie à 100% : Chaque véhicule possède 1 Chauffeur Titulaire + notre Pool de 3 Chauffeurs Suppléants (Permis D & 4x4). Même si un titulaire est en congé maladie, un suppléant est affecté automatiquement sans bloquer la voiture.';
      } else {
        replyText =
          'Je peux calculer votre devis exact (Ville vs Hors-Ville, Retrait Agence 0 FCFA vs Pickup GPS), vérifier le Code PIN de départ ou vous transférer en 1 clic à un conseiller humain.';
      }

      const botMsg: ChatMessage = {
        id: `chat-b-${Date.now() + 1}`,
        sender: isHumanAgentConnected ? 'HUMAN_AGENT' : 'AI_BOT',
        senderName: isHumanAgentConnected ? 'Armel K. (Support Client Direct)' : 'Assistant IA cadja auto SARL 24/7',
        text: replyText,
        timestamp: nowStr,
      };

      setChatMessages((prev) => [...prev, userMsg, botMsg]);
    },
    [isHumanAgentConnected]
  );

  const escalateToHumanAgent = useCallback(() => {
    setIsHumanAgentConnected(true);
    const nowStr = new Date().toTimeString().slice(0, 5);
    const agentMsg: ChatMessage = {
      id: `chat-human-${Date.now()}`,
      sender: 'HUMAN_AGENT',
      senderName: 'Armel K. — Conseiller Support Humain',
      text: 'Bonjour ! Je prends le relais de l’IA avec l’historique complet de votre conversation. Je peux valider vos pièces KYC, ajuster une prise en charge GPS ou vous assister sur WhatsApp Business.',
      timestamp: nowStr,
    };
    setChatMessages((prev) => [...prev, agentMsg]);
  }, []);

  const value = useMemo(
    () => ({
      activeRole,
      setActiveRole,
      vehicles,
      drivers,
      clients,
      bookings,
      expenses,
      payments,
      incidentSwaps,
      geofenceAlerts,
      chatMessages,
      isHumanAgentConnected,
      notifications,
      activeClientId,
      setActiveClientId,
      activeDriverId,
      setActiveDriverId,
      preselectedVehicleId,
      setPreselectedVehicleId,
      createBooking,
      createB2BBatchBookings,
      cancelBooking,
      reportClientNoShow,
      rescheduleBooking,
      reorderBooking,
      triggerDriverEnRoute,
      advanceDriverApproach,
      validateDepartureWithPinOrQr,
      notifyClientVehicleNotDelivered,
      triggerEndCountdown3hNotification,
      declareDriverSickLeave,
      restoreDriverActive,
      performExpressSickReplacement,
      performVehicleBreakdownSwap,
      addVehicle,
      updateVehiclePhoto,
      deleteVehicle,
      deleteDriver,
      reassignDriverToVehicle,
      applyDriverAbsencePenalty,
      recruitDriver,
      updateDriverPhoto,
      addVehicleExpense,
      rateDriverFromClient,
      rateClientFromDriver,
      updateBookingOvertime,
      sendOvertimePaymentLink,
      deductOvertimeFromCaution,
      simulateGeofenceBreach,
      acknowledgeGeofenceAlert,
      sendChatMessage,
      escalateToHumanAgent,
      dismissNotification,
    }),
    [
      activeRole,
      vehicles,
      drivers,
      clients,
      bookings,
      expenses,
      payments,
      incidentSwaps,
      geofenceAlerts,
      chatMessages,
      isHumanAgentConnected,
      notifications,
      activeClientId,
      activeDriverId,
      preselectedVehicleId,
      createBooking,
      createB2BBatchBookings,
      cancelBooking,
      reportClientNoShow,
      rescheduleBooking,
      reorderBooking,
      triggerDriverEnRoute,
      advanceDriverApproach,
      validateDepartureWithPinOrQr,
      notifyClientVehicleNotDelivered,
      triggerEndCountdown3hNotification,
      declareDriverSickLeave,
      restoreDriverActive,
      performExpressSickReplacement,
      performVehicleBreakdownSwap,
      addVehicle,
      updateVehiclePhoto,
      deleteVehicle,
      deleteDriver,
      reassignDriverToVehicle,
      applyDriverAbsencePenalty,
      recruitDriver,
      updateDriverPhoto,
      addVehicleExpense,
      rateDriverFromClient,
      rateClientFromDriver,
      updateBookingOvertime,
      sendOvertimePaymentLink,
      deductOvertimeFromCaution,
      simulateGeofenceBreach,
      acknowledgeGeofenceAlert,
      sendChatMessage,
      escalateToHumanAgent,
      dismissNotification,
    ]
  );

  return <FleetContext.Provider value={value}>{children}</FleetContext.Provider>;
};

export function useFleet(): FleetContextType {
  const ctx = useContext(FleetContext);
  if (!ctx) {
    throw new Error('useFleet must be used within a FleetProvider');
  }
  return ctx;
}
