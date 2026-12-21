import { type CareCode, type Fiber, type MaterialMetric, type Season } from "../utils/materialMeta";
import type { MaterialStatus } from "@repo/shared/materials";

export interface CompositionItem {
  fiber: Fiber;
  percent: number;
}

export interface ProcessStep {
  title: string;
  titleEn: string;
  detail: string;
  detailEn: string;
}

export type MaterialMetrics = Record<MaterialMetric, number | null>;

/** Cây vải trong kho thuộc chất liệu (chỉ đọc ở màn chất liệu) */
export interface MaterialFabricRoll {
  id: string;
  code: string;
  name: string;
  color: string | null;
  remainingMeters: number;
  isLow: boolean;
}

export interface MaterialSlideItem {
  src: string;
  label?: string;
  hex?: string;
}

export interface AdminMaterialListItem {
  id: string;
  code: string;
  name: string;
  origin: string | null;
  cover: string | null;
  slides: MaterialSlideItem[];
  composition: CompositionItem[];
  metrics: MaterialMetrics;
  seasons: Season[];
  metersPerTop: number | null;
  isActive: boolean;
  status: MaterialStatus;
  rollCount: number;
  remainingMeters: number;
  /** Số thân áo còn may được từ kho; null khi chưa có định mức */
  topsAvailable: number | null;
}

export interface MaterialColorOption {
  id: string;
  name: string;
  nameEn: string | null;
  hex: string;
}

export interface MaterialColorImage {
  colorId: string;
  image: string;
  images?: string[];
}

export interface AdminMaterialDetail {
  id: string;
  code: string;
  name: string;
  nameEn: string | null;
  origin: string | null;
  originEn: string | null;
  description: string | null;
  descriptionEn: string | null;
  colorIds: string[];
  colorImages: MaterialColorImage[];
  availableColors: MaterialColorOption[];
  composition: CompositionItem[];
  processSteps: ProcessStep[];
  closeupImages: string[];
  videoUrl: string | null;
  metrics: MaterialMetrics;
  seasons: Season[];
  careCodes: CareCode[];
  careNote: string | null;
  careNoteEn: string | null;
  metersPerTop: number | null;
  metersPerPants: number | null;
  isActive: boolean;
  status: MaterialStatus;
  rolls: MaterialFabricRoll[];
  canDelete: boolean;
  updatedAt: string;
}
