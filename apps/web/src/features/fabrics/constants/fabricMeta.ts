import {
  Ban,
  CloudFog,
  CloudSun,
  Droplets,
  Hand,
  Shirt,
  Snowflake,
  Sparkles,
  Thermometer,
  WashingMachine,
  type LucideIcon,
} from "lucide-react";
import type { CareCode } from "@repo/shared/materials";
import { FABRIC_SEASON_ICONS } from "@/components/shared/fabricCard.utils";

/** Biểu tượng mùa — dùng chung từ fabricCard.utils */
export const SEASON_ICONS = FABRIC_SEASON_ICONS;

export const CARE_ICONS: Record<CareCode, LucideIcon> = {
  HAND_WASH: Hand,
  MACHINE_GENTLE: WashingMachine,
  COLD_WATER: Snowflake,
  NO_BLEACH: Ban,
  NO_WRING: Droplets,
  DRY_SHADE: CloudSun,
  IRON_LOW: Thermometer,
  STEAM: CloudFog,
  DRY_CLEAN: Sparkles,
  STORE_HANGING: Shirt,
};
