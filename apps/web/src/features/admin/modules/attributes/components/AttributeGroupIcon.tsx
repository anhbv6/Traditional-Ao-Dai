import { createElement } from "react";
import { type LucideProps } from "lucide-react";
import { resolveGroupIcon } from "../utils/attributeMeta";

/** Icon của nhóm thuộc tính: ưu tiên icon admin chọn riêng, lùi về icon theo mã khởi tạo rồi Tag */
export function AttributeGroupIcon({ code, icon, ...props }: { code: string; icon?: string | null } & LucideProps) {
  return createElement(resolveGroupIcon(code, icon), props);
}
