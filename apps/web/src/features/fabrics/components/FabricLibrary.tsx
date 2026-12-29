"use client";

import { useMemo, useState } from "react";
import { FabricCard } from "@/components/shared/FabricCard";
import { Reveal } from "@/components/shared/Reveal";
import type { FabricMaterial } from "../types/fabrics.types";
import { FabricDetailDialog } from "./FabricDetailDialog";

interface FabricLibraryProps {
  materials: FabricMaterial[];
  /** Mã vải từ URL `?fabric=<CODE>` để mở sẵn hộp thoại chi tiết khi vào link trực tiếp */
  initialFabricCode?: string;
}

/** Đồng bộ `?fabric=<CODE>` trên thanh địa chỉ mà không làm tải lại hay giật cuộn trang */
function syncFabricQueryParam(code: string | null) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (code) url.searchParams.set("fabric", code);
  else url.searchParams.delete("fabric");
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}

/**
 * Thư mục vải: lưới thẻ vuông 1:1 tối đa 5 cột và hộp thoại chi tiết vải có deep-link `?fabric=<code>`.
 */
export function FabricLibrary({ materials, initialFabricCode }: FabricLibraryProps) {
  const initialMaterial = useMemo(() => {
    if (!initialFabricCode) return null;
    const needle = initialFabricCode.toLowerCase();
    return materials.find((item) => item.code.toLowerCase() === needle) ?? null;
  }, [initialFabricCode, materials]);

  const [selected, setSelected] = useState<{ material: FabricMaterial; swatchId?: string } | null>(() =>
    initialMaterial ? { material: initialMaterial } : null,
  );
  const [open, setOpen] = useState(() => Boolean(initialMaterial));

  const openMaterial = (material: FabricMaterial, swatchId?: string) => {
    setSelected({ material, swatchId });
    setOpen(true);
    syncFabricQueryParam(material.code);
  };

  const handleDialogOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) syncFabricQueryParam(null);
  };

  return (
    <div>
      <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {materials.map((material, index) => (
          <li key={material.code}>
            <Reveal delay={(index % 5) * 0.04}>
              <FabricCard
                material={material}
                priority={index < 5}
                autoPlayDelayMs={(index % 5) * 550}
                onSelect={(swatchId) => openMaterial(material, swatchId)}
              />
            </Reveal>
          </li>
        ))}
      </ul>

      <FabricDetailDialog
        material={selected?.material ?? null}
        initialSwatchId={selected?.swatchId}
        open={open}
        onOpenChange={handleDialogOpenChange}
        onClosed={() => setSelected(null)}
      />
    </div>
  );
}
