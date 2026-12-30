export type DevArea = "storefront" | "auth" | "admin" | "infra";

export type DevScreenStatus = "done" | "partial" | "mock" | "missing";

export type DevTrack = "fe" | "be" | "cms";

export type DevPriority = "high" | "medium" | "low";

export interface DevWorkItem {
  id: string;
  /** true = đã hoàn thành ổn thỏa trong codebase; false/undefined = việc còn cần làm */
  completed?: boolean;
  /** Mức ưu tiên cho việc còn cần làm */
  priority?: DevPriority;
  text: string;
}

export interface DevScreenItem {
  id: string;
  area: DevArea;
  group: string;
  name: string;
  route: string;
  /** Đường dẫn mở trực tiếp để kiểm tra nhanh (chỉ gán với route tĩnh có thật) */
  href?: string;
  status: DevScreenStatus;
  dataSource: string;
  summary: string;
  features: string[];
  /** Toàn bộ đầu mục kỹ thuật (gồm cả đã hoàn thành ổn thỏa lẫn còn cần làm) chia theo FE / BE / CMS */
  work: Record<DevTrack, DevWorkItem[]>;
}

export interface DevFlatWorkItem extends DevWorkItem {
  track: DevTrack;
  screenId: string;
  screenName: string;
  area: DevArea;
  route: string;
}

export interface DevInventoryUserState {
  checked: Record<string, boolean>;
  notes: Record<string, string>;
}
