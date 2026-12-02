import toyotaCorollaImg from '../assets/images/toyota_corolla_berline_1793821292455.jpg';
import mercedesClasseCImg from '../assets/images/mercedes_classe_c_amg_1793821314030.jpg';
import lexusRx350Img from '../assets/images/lexus_rx350_fsport_1793821296369.jpg';
import toyotaPradoImg from '../assets/images/toyota_prado_txl_1793821294558.jpg';
import fordRangerImg from '../assets/images/ford_ranger_wildtrak_1793821300403.jpg';
import toyotaHiluxImg from '../assets/images/toyota_hilux_4x4_1793821297338.jpg';
import toyotaHiaceImg from '../assets/images/toyota_hiace_minibus_1793821299832.jpg';
import toyotaCoasterImg from '../assets/images/toyota_coaster_bus_1793821300182.jpg';

import driverVip1Img from '../assets/images/driver_vip_portrait_1_1793824958130.jpg';
import driverVip2Img from '../assets/images/driver_vip_portrait_2_1793824958062.jpg';
import driver4x4Img from '../assets/images/driver_4x4_portrait_3_1793824959444.jpg';
import driverBusImg from '../assets/images/driver_bus_portrait_4_1793824962832.jpg';
import driverBackupImg from '../assets/images/driver_backup_portrait_5_1793824961448.jpg';

export const VEHICLE_IMAGE_MAP: Record<string, string> = {
  corolla: toyotaCorollaImg,
  mercedes: mercedesClasseCImg,
  lexus: lexusRx350Img,
  prado: toyotaPradoImg,
  ranger: fordRangerImg,
  hilux: toyotaHiluxImg,
  hiace: toyotaHiaceImg,
  coaster: toyotaCoasterImg,
};

export const DRIVER_PORTRAIT_MAP: Record<string, string> = {
  vip_1: driverVip1Img,
  vip_2: driverVip2Img,
  offroad_3: driver4x4Img,
  bus_4: driverBusImg,
  backup_5: driverBackupImg,
};

export function resolveVehicleImage(modelOrKey: string): string {
  const normalized = modelOrKey.toLowerCase();
  const match = Object.keys(VEHICLE_IMAGE_MAP).find((key) => normalized.includes(key));
  return match ? VEHICLE_IMAGE_MAP[match] : toyotaCorollaImg;
}
