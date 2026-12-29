"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useLenis } from "lenis/react";
import { type Locale } from "@repo/shared";
import { type OrderMeasurements } from "@repo/shared/orders";
import { useCartStore } from "@/features/cart";
import { showToast } from "@/components/ui/toast";
import {
  BESPOKE_MEASUREMENT_TO_ORDER_KEY,
  COLORS,
  DEFAULT_CONFIG,
  MEASUREMENT_FIELDS,
  OCCASION_PRESETS,
  STYLE_IMAGES,
  type BespokeConfig,
  type ColorId,
  type FabricId,
  type Occasion,
} from "../constants/bespokeOptions";
import { quoteBespoke } from "../utils/pricing";
import { measurementsSchema, type MeasurementsInput } from "../validations/bespoke.validation";
import { useMeasurementDraftStore } from "../store/measurementDraftStore";

const normalizeAscii = (raw: string) =>
  raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Ánh xạ tên / mã vải từ Thư mục vải sang nhóm chất liệu gần nhất của màn May đo */
function inferBespokeFabric(raw: string): FabricId | null {
  const normalized = normalizeAscii(raw);
  if (normalized.includes("gam") || normalized.includes("brocade")) return "brocade";
  if (normalized.includes("nhung") || normalized.includes("velvet")) return "velvet";
  if (normalized.includes("voan") || normalized.includes("chiffon")) return "chiffon";
  if (normalized.includes("satin") || normalized.includes("phi")) return "satin";
  if (normalized.includes("lua") || normalized.includes("silk") || normalized.includes("to tam")) return "silk";
  return null;
}

/** Ánh xạ tên màu từ Thư mục vải sang tông màu gần nhất trên hình minh hoạ */
function inferBespokeColor(raw: string): ColorId | null {
  const normalized = normalizeAscii(raw);
  if (normalized.includes("do do") || normalized.includes("burgundy") || normalized.includes("ruou")) return "burgundy";
  if (normalized.includes("do") || normalized.includes("son") || normalized.includes("red")) return "vermilion";
  if (normalized.includes("vang") || normalized.includes("gold") || normalized.includes("ochre")) return "ochre";
  if (normalized.includes("hong") || normalized.includes("blush") || normalized.includes("pink")) return "blush";
  if (normalized.includes("trang") || normalized.includes("kem") || normalized.includes("nga") || normalized.includes("ivory") || normalized.includes("white")) return "ivory";
  if (normalized.includes("ngoc") || normalized.includes("xanh la") || normalized.includes("jade") || normalized.includes("green")) return "jade";
  if (normalized.includes("cham") || normalized.includes("xanh") || normalized.includes("indigo") || normalized.includes("blue") || normalized.includes("navy")) return "indigo";
  if (normalized.includes("den") || normalized.includes("black")) return "black";
  return null;
}

const EMPTY_MEASUREMENTS = Object.fromEntries(MEASUREMENT_FIELDS.map((field) => [field.id, ""])) as MeasurementsInput;

/** Id phần Số đo — cuộn tới khi số đo chưa hợp lệ lúc thêm vào giỏ */
export const MEASUREMENTS_SECTION_ID = "bespoke-measurements";

/**
 * Trạng thái màn May áo dài theo yêu cầu:
 * - `config`: toàn bộ lựa chọn; chọn DỊP MẶC áp bộ gợi ý (OCCASION_PRESETS), khách đổi lẻ từng mục sau đó.
 * - Số đo riêng: React Hook Form + Zod (chỉ kiểm tra khi chọn "Tự nhập số đo").
 * - Báo giá / thời gian tính lại mỗi lần đổi (hàm thuần `quoteBespoke`).
 * - Thêm vào giỏ: truyền đủ `bespoke`, `measurementValues` và `customNote` để đơn hàng giữ trọn ghi chú cho thợ may.
 */
export function useBespoke() {
  const t = useTranslations("BespokePage");
  const locale = useLocale() as Locale;
  const lenis = useLenis();
  const searchParams = useSearchParams();

  // Khi khách bấm "May đo" từ Thư mục vải → gợi ý sẵn dòng vải, màu gần nhất và ghi chú mã/màu vải
  const [config, setConfig] = useState<BespokeConfig>(() => {
    const rawFabric = [searchParams.get("fabricName") ?? "", searchParams.get("fabric") ?? ""].join(" ").trim();
    const rawColor = searchParams.get("color")?.trim() ?? "";
    const inferredFabric = rawFabric ? inferBespokeFabric(rawFabric) : null;
    const inferredColor = rawColor ? inferBespokeColor(rawColor) : null;
    return {
      ...DEFAULT_CONFIG,
      ...(inferredFabric ? { fabric: inferredFabric } : {}),
      ...(inferredColor ? { color: inferredColor } : {}),
    };
  });

  const [notes, setNotes] = useState(() => {
    const code = searchParams.get("fabric")?.trim().slice(0, 60);
    const name = searchParams.get("fabricName")?.trim().slice(0, 120);
    const color = searchParams.get("color")?.trim().slice(0, 60);
    if (!code && !name) return "";
    const label = name && code ? `${name} (${code})` : (name ?? code ?? "");
    return color
      ? t("labels.fabricPrefillWithColor", { fabric: label, color })
      : t("labels.fabricPrefill", { fabric: label });
  });

  const measurementsForm = useForm<MeasurementsInput>({
    resolver: zodResolver(measurementsSchema),
    mode: "onTouched",
    defaultValues: EMPTY_MEASUREMENTS,
  });

  const quote = quoteBespoke(config);

  // Lưu nháp số đo vào localStorage mỗi lần khách gõ (đăng ký theo dõi form, không setState trong effect)
  useEffect(() => {
    const { subscribe } = measurementsForm;
    return subscribe({
      formState: { values: true },
      callback: ({ values }) => useMeasurementDraftStore.getState().save(values as Record<string, string>),
    });
  }, [measurementsForm]);

  /** Mở "Tự nhập số đo" lần đầu → điền lại số đo nháp đã lưu (F5 không mất) */
  const restoreDraft = () => {
    const draft = useMeasurementDraftStore.getState().values;
    const isEmpty = Object.values(measurementsForm.getValues()).every((value) => !value);
    if (draft && isEmpty) measurementsForm.reset({ ...EMPTY_MEASUREMENTS, ...draft });
  };

  const setOption = <K extends keyof BespokeConfig>(key: K, value: BespokeConfig[K]) => {
    if (key === "measureMode" && value === "custom") restoreDraft();
    setConfig((current) => ({ ...current, [key]: value }));
  };

  /** Chọn dịp mặc → áp bộ gợi ý (giữ nguyên cách lấy số đo / size / thời gian khách đã chọn) */
  const selectOccasion = (occasion: Occasion) =>
    setConfig((current) => ({ ...current, occasion, ...OCCASION_PRESETS[occasion] }));

  const reset = () => {
    setConfig(DEFAULT_CONFIG);
    setNotes("");
    measurementsForm.reset(EMPTY_MEASUREMENTS);
    if (lenis) lenis.scrollTo(0, { duration: 0.8 });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  /** Bản mô tả thiết kế (nhãn đã dịch) — lưu kèm dòng giỏ hàng để thợ may / khách xem lại */
  const describe = (measurements?: MeasurementsInput): Record<string, string> => {
    const spec: Record<string, string> = {
      [t("summary.specs.style")]: t(`options.style.${config.style}.label`),
      [t("summary.specs.fabric")]: t(`options.fabric.${config.fabric}.label`),
      [t("summary.specs.collar")]: t(`options.collar.${config.collar}`),
      [t("summary.specs.sleeve")]: t(`options.sleeve.${config.sleeve}`),
      [t("summary.specs.length")]: t(`options.length.${config.length}`),
      [t("summary.specs.decoration")]:
        config.decoration === "embroidery"
          ? `${t("options.decoration.embroidery.label")} · ${t(`options.motif.${config.motif}`)}`
          : t(`options.decoration.${config.decoration}.label`),
      [t("summary.specs.pants")]: t(`options.pants.${config.pants}.label`),
      [t("summary.specs.timeline")]: t(`options.timeline.${config.timeline}.label`),
    };
    if (config.measureMode === "studio") spec[t("summary.specs.measurements")] = t("options.measureMode.studio.label");
    if (measurements) {
      MEASUREMENT_FIELDS.forEach((field) => {
        spec[t(`options.measurement.${field.id}`)] = `${measurements[field.id]} ${t("labels.unit")}`;
      });
    }
    if (notes.trim()) spec[t("summary.notes")] = notes.trim();
    return spec;
  };

  const addToCart = async () => {
    let measurements: MeasurementsInput | undefined;
    if (config.measureMode === "custom") {
      const valid = await measurementsForm.trigger();
      if (!valid) {
        showToast.error(t("cart.invalid"));
        document.getElementById(MEASUREMENTS_SECTION_ID)?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      measurements = measurementsForm.getValues();
    }

    const measurementValues: OrderMeasurements | undefined = measurements
      ? Object.fromEntries(
          MEASUREMENT_FIELDS.map((field) => [
            BESPOKE_MEASUREMENT_TO_ORDER_KEY[field.id],
            Number(measurements[field.id].replace(",", ".")),
          ])
        )
      : undefined;

    const trimmedNote = notes.trim() || undefined;
    const styleLabel = t(`options.style.${config.style}.label`);
    useCartStore.getState().addItem({
      name: t("cart.name", { style: styleLabel }),
      slug: `custom-${config.style}`,
      href: "/custom",
      image: STYLE_IMAGES[config.style],
      price: quote.total,
      color: t(`options.color.${config.color}`),
      size: config.measureMode === "standard" ? config.size : t("summary.customMeasurements"),
      measurements: describe(measurements),
      measurementValues,
      customNote: trimmedNote,
      bespoke: config,
    });
    showToast.action(t("cart.added"), `${styleLabel} · ${t(`options.fabric.${config.fabric}.label`)}`);
  };

  const colorHex = COLORS.find((color) => color.id === config.color)?.hex ?? COLORS[0].hex;

  return {
    t,
    locale,
    config,
    setOption,
    selectOccasion,
    notes,
    setNotes,
    measurementsForm,
    quote,
    colorHex,
    addToCart,
    reset,
  };
}
