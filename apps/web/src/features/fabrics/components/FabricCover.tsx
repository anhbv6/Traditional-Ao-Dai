import Image from "next/image";
import { cn } from "@/lib/utils";
import { mainFiber, resolveMaterialCover, weaveStyle } from "@/components/shared/fabricCard.utils";
import type { FabricMaterial } from "../types/fabrics.types";

interface FabricCoverProps {
  material: FabricMaterial;
  /** Ảnh cụ thể trong gallery — bỏ trống thì lấy ảnh bìa mặc định */
  src?: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}

/**
 * Ảnh mặt vải: ảnh cận / ảnh màu do admin tải hoặc "mặt vải" vẽ bằng CSS theo sợi / thanh đo
 * khi chất liệu chưa có ảnh — để thư mục không bao giờ có ô trống.
 */
export function FabricCover({ material, src, sizes, priority = false, className }: FabricCoverProps) {
  const image = src ?? resolveMaterialCover(material);

  return (
    <div className={cn("relative overflow-hidden bg-(--bg-secondary)", className)}>
      {image ? (
        <Image
          src={image}
          alt={material.name}
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover transition-transform duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 transition-transform duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
          style={weaveStyle(mainFiber(material), material.metrics)}
        />
      )}
    </div>
  );
}
