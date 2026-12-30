"use client";

import { useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileCode2,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  DEV_ALL_WORK,
  DEV_AREAS,
  DEV_PRIORITY_META,
  DEV_SCREENS,
  DEV_STATUS_META,
  DEV_TRACK_META,
  flattenScreenWork,
} from "../data/devInventoryData";
import { useDevInventoryState } from "../hooks/useDevInventoryState";
import type {
  DevArea,
  DevFlatWorkItem,
  DevPriority,
  DevScreenItem,
  DevScreenStatus,
  DevTrack,
} from "../types/devView.types";
import { DevScreenDetailDrawer } from "./DevScreenDetailDrawer";

type ViewMode = "screens" | "backlog" | "summary";
type TrackFilter = "all" | "pending" | DevTrack;
type BacklogStatusFilter = "open" | "done" | "all";

const PRIORITY_ORDER: Record<DevPriority, number> = { high: 0, medium: 1, low: 2 };
const TRACKS: readonly DevTrack[] = ["fe", "be", "cms"];
const AREA_ORDER: readonly DevArea[] = ["storefront", "auth", "admin", "infra"];

interface DevInventoryViewProps {
  swaggerUrl: string;
}

/**
 * Màn giao diện kiểm kê dự án ngoài luồng (/dev-view):
 * - Kiểm kê toàn bộ màn hình Storefront, Auth, Admin và Hạ tầng cùng trạng thái & chức năng trọng tâm.
 * - Hiển thị đầy đủ CẢ các đầu mục ĐÃ HOÀN THÀNH ổn thỏa lẫn việc CÒN CẦN LÀM chia rõ FE · BE · CMS.
 */
export function DevInventoryView({ swaggerUrl }: DevInventoryViewProps) {
  const { state, toggleTodo, setNote, resetAll } = useDevInventoryState();

  const [view, setView] = useState<ViewMode>("screens");
  const [areaFilter, setAreaFilter] = useState<"all" | DevArea>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | DevScreenStatus>("all");
  const [trackFilter, setTrackFilter] = useState<TrackFilter>("all");
  const [search, setSearch] = useState("");

  const [backlogStatus, setBacklogStatus] = useState<BacklogStatusFilter>("open");
  const [backlogPriority, setBacklogPriority] = useState<"all" | DevPriority>("all");
  const [backlogArea, setBacklogArea] = useState<"all" | DevArea>("all");

  const [activeScreenId, setActiveScreenId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isWorkDone = (item: Pick<DevFlatWorkItem, "id" | "completed">) =>
    Boolean(item.completed || state.checked[item.id]);

  const countOpenOf = (screen: DevScreenItem, track?: DevTrack) => {
    const items = track ? screen.work[track] : flattenScreenWork(screen);
    return items.filter((item) => !isWorkDone(item)).length;
  };

  const countDoneOf = (screen: DevScreenItem, track?: DevTrack) => {
    const items = track ? screen.work[track] : flattenScreenWork(screen);
    return items.filter((item) => isWorkDone(item)).length;
  };

  // ─── Số liệu KPI tổng quan ─────────────────────────────────────────────────
  const stats = useMemo(() => {
    const total = DEV_SCREENS.length;
    const doneScreens = DEV_SCREENS.filter((s) => s.status === "done").length;
    const partial = DEV_SCREENS.filter((s) => s.status === "partial").length;
    const mock = DEV_SCREENS.filter((s) => s.status === "mock").length;
    const missing = DEV_SCREENS.filter((s) => s.status === "missing").length;

    const totalWork = DEV_ALL_WORK.length;
    const doneWork = DEV_ALL_WORK.filter((w) => w.completed || state.checked[w.id]).length;
    const openWork = totalWork - doneWork;

    const byTrack = {
      fe: {
        total: DEV_ALL_WORK.filter((w) => w.track === "fe").length,
        done: DEV_ALL_WORK.filter((w) => w.track === "fe" && (w.completed || state.checked[w.id])).length,
      },
      be: {
        total: DEV_ALL_WORK.filter((w) => w.track === "be").length,
        done: DEV_ALL_WORK.filter((w) => w.track === "be" && (w.completed || state.checked[w.id])).length,
      },
      cms: {
        total: DEV_ALL_WORK.filter((w) => w.track === "cms").length,
        done: DEV_ALL_WORK.filter((w) => w.track === "cms" && (w.completed || state.checked[w.id])).length,
      },
    };

    const highOpen = DEV_ALL_WORK.filter(
      (w) => !w.completed && !state.checked[w.id] && w.priority === "high"
    ).length;

    return {
      total,
      doneScreens,
      partial,
      mock,
      missing,
      totalWork,
      doneWork,
      openWork,
      byTrack,
      highOpen,
    };
  }, [state.checked]);

  // ─── Danh sách màn hình sau khi lọc ────────────────────────────────────────
  const filteredByArea = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = DEV_SCREENS.filter((screen) => {
      if (areaFilter !== "all" && screen.area !== areaFilter) return false;
      if (statusFilter !== "all" && screen.status !== statusFilter) return false;
      if (trackFilter === "pending" && countOpenOf(screen) === 0) return false;
      if (
        (trackFilter === "fe" || trackFilter === "be" || trackFilter === "cms") &&
        countOpenOf(screen, trackFilter) === 0
      ) {
        return false;
      }
      if (q) {
        const haystack = [
          screen.name,
          screen.route,
          screen.group,
          screen.summary,
          screen.dataSource,
          ...screen.features,
          ...flattenScreenWork(screen).map((item) => item.text),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return AREA_ORDER.map((area) => ({
      area,
      items: matched.filter((screen) => screen.area === area),
    })).filter((group) => group.items.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- countOpenOf chỉ phụ thuộc state.checked
  }, [areaFilter, statusFilter, trackFilter, search, state.checked]);

  // ─── Đầu mục FE / BE / CMS (hỗ trợ xem Cần làm / Đã hoàn thành / Tất cả) ───
  const backlogByTrack = useMemo(() => {
    const filtered = DEV_ALL_WORK.filter((item) => {
      const done = Boolean(item.completed || state.checked[item.id]);
      if (backlogStatus === "open" && done) return false;
      if (backlogStatus === "done" && !done) return false;
      if (backlogPriority !== "all") {
        // Việc baseline đã hoàn thành không có priority → chỉ khớp khi lọc "Mọi mức ưu tiên"
        if (item.completed || item.priority !== backlogPriority) return false;
      }
      if (backlogArea !== "all" && item.area !== backlogArea) return false;
      return true;
    });

    return TRACKS.map((track) => ({
      track,
      items: filtered
        .filter((item) => item.track === track)
        .sort((a, b) => {
          const aDone = Number(Boolean(a.completed || state.checked[a.id]));
          const bDone = Number(Boolean(b.completed || state.checked[b.id]));
          if (aDone !== bDone) return aDone - bDone;
          const aP = a.priority ? PRIORITY_ORDER[a.priority] : 3;
          const bP = b.priority ? PRIORITY_ORDER[b.priority] : 3;
          return aP - bP;
        }),
    }));
  }, [backlogStatus, backlogPriority, backlogArea, state.checked]);

  const highPriorityOpen = useMemo(
    () => DEV_ALL_WORK.filter((item) => !item.completed && !state.checked[item.id] && item.priority === "high"),
    [state.checked]
  );

  const activeScreen = useMemo(
    () => (activeScreenId ? DEV_SCREENS.find((s) => s.id === activeScreenId) ?? null : null),
    [activeScreenId]
  );

  const handleCopyMarkdown = async () => {
    const lines = [
      "# Báo cáo Kiểm kê Dự án Thiên Canh",
      "",
      `- Tổng hạng mục: **${stats.total}** (Hoàn thiện: ${stats.doneScreens} · Cần bổ sung: ${stats.partial} · Mock/Local: ${stats.mock} · Chưa làm: ${stats.missing})`,
      `- Đầu mục kỹ thuật: **${stats.doneWork}/${stats.totalWork}** đã hoàn thành (${Math.round((stats.doneWork / stats.totalWork) * 100)}%) · Còn lại **${stats.openWork}** (FE: ${stats.byTrack.fe.total - stats.byTrack.fe.done} · BE: ${stats.byTrack.be.total - stats.byTrack.be.done} · CMS: ${stats.byTrack.cms.total - stats.byTrack.cms.done})`,
      "",
    ];

    for (const track of TRACKS) {
      const list = DEV_ALL_WORK.filter((t) => t.track === track);
      const pending = list.filter((t) => !t.completed);
      const completed = list.filter((t) => t.completed);
      lines.push(`## ${DEV_TRACK_META[track].title}`);
      lines.push("### Cần làm");
      if (pending.length === 0) lines.push("- Không còn");
      for (const item of pending) {
        const mark = state.checked[item.id] ? "x" : " ";
        const pLabel = DEV_PRIORITY_META[item.priority ?? "medium"].label;
        lines.push(`- [${mark}] **(${pLabel})** [${item.screenName}] ${item.text}`);
      }
      lines.push("### Đã hoàn thành ổn thỏa");
      if (completed.length === 0) lines.push("- Không áp dụng");
      for (const item of completed) {
        lines.push(`- [x] [${item.screenName}] ${item.text}`);
      }
      lines.push("");
    }

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Bỏ qua nếu trình duyệt chặn clipboard
    }
  };

  const handleReset = () => {
    if (window.confirm("Đặt lại toàn bộ dấu tích tiến độ và ghi chú đã lưu trên trình duyệt?")) {
      resetAll();
    }
  };

  return (
    <div className="admin-shell min-h-screen bg-[#FAFAFA] text-[#09090B] antialiased">
      {/* Header cố định */}
      <header className="sticky top-0 z-30 border-b border-[#E4E4E7] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#18181B] text-white">
              <FileCode2 size={18} />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-lg font-semibold tracking-tight text-[#09090B]">
                  Kiểm kê dự án Thiên Canh
                </h1>
                <span className="rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-2 py-0.5 font-mono text-2xs text-[#52525B]">
                  /dev-view
                </span>
              </div>
              <p className="truncate text-xs text-[#71717A]">
                Toàn cảnh màn hình, đầu mục đã hoàn thành ổn thỏa và việc cần làm tiếp theo (FE · BE · CMS)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={swaggerUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F4F4F5]"
            >
              Swagger API
              <ExternalLink size={13} />
            </a>
            <Link
              href="/admin/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F4F4F5]"
            >
              Admin
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F4F4F5]"
            >
              Storefront
            </Link>
            <button
              type="button"
              onClick={() => void handleCopyMarkdown()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#18181B] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#09090B]"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? "Đã sao chép MD" : "Sao chép MD"}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
              title="Đặt lại dấu tích & ghi chú"
            >
              <RotateCcw size={13} />
              Đặt lại
            </button>
          </div>
        </div>

        {/* Thanh chuyển chế độ xem */}
        <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 sm:px-6">
          {[
            { id: "screens" as const, label: `Kiểm kê theo Màn hình (${stats.total})` },
            { id: "backlog" as const, label: `Công việc FE · BE · CMS (${stats.doneWork} xong · ${stats.openWork} còn)` },
            { id: "summary" as const, label: "Tổng quan tiến độ" },
          ].map((tab) => {
            const active = view === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setView(tab.id)}
                className={cn(
                  "cursor-pointer whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "border-[#18181B] text-[#09090B]"
                    : "border-transparent text-[#71717A] hover:text-[#09090B]"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {/* Khối KPI nhanh */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            {
              label: "Màn hoàn thiện",
              value: `${stats.doneScreens}/${stats.total}`,
              sub: `${stats.partial} bổ sung · ${stats.mock} mock · ${stats.missing} chưa làm`,
              dot: "bg-emerald-500",
            },
            {
              label: "Hạng mục đã xong",
              value: `${stats.doneWork}/${stats.totalWork}`,
              sub: `Đạt ${Math.round((stats.doneWork / stats.totalWork) * 100)}% tổng đầu mục`,
              dot: "bg-[#18181B]",
            },
            {
              label: "Frontend (FE)",
              value: `${stats.byTrack.fe.done}/${stats.byTrack.fe.total}`,
              sub: `Còn ${stats.byTrack.fe.total - stats.byTrack.fe.done} việc cần làm`,
              dot: DEV_TRACK_META.fe.dotClass,
            },
            {
              label: "Backend (BE)",
              value: `${stats.byTrack.be.done}/${stats.byTrack.be.total}`,
              sub: `Còn ${stats.byTrack.be.total - stats.byTrack.be.done} việc cần làm`,
              dot: DEV_TRACK_META.be.dotClass,
            },
            {
              label: "Nội dung (CMS)",
              value: `${stats.byTrack.cms.done}/${stats.byTrack.cms.total}`,
              sub: `Còn ${stats.byTrack.cms.total - stats.byTrack.cms.done} việc cần làm`,
              dot: DEV_TRACK_META.cms.dotClass,
            },
            {
              label: "Ưu tiên Cao còn lại",
              value: stats.highOpen,
              sub: `Tổng việc tồn: ${stats.openWork}`,
              dot: "bg-rose-500",
            },
          ].map((card) => (
            <div
              key={card.label}
              className="flex flex-col justify-between gap-1 rounded-xl border border-[#E4E4E7] bg-white p-3.5 shadow-2xs"
            >
              <div className="flex items-center gap-1.5 text-xs text-[#71717A]">
                <span className={cn("h-2 w-2 shrink-0 rounded-full", card.dot)} />
                <span className="truncate">{card.label}</span>
              </div>
              <div className="font-mono text-2xl font-bold tracking-tight text-[#09090B] tabular-nums">
                {card.value}
              </div>
              <div className="truncate text-2xs text-[#71717A]">{card.sub}</div>
            </div>
          ))}
        </section>

        {/* TAB 1: KIỂM KÊ THEO MÀN HÌNH */}
        {view === "screens" && (
          <section className="space-y-5">
            <div className="space-y-3 rounded-xl border border-[#E4E4E7] bg-white p-4 shadow-2xs">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1">
                  <Search
                    size={15}
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[#A1A1AA]"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Tìm theo tên màn, đường dẫn (/admin/..., /cart), việc đã làm hoặc việc cần làm..."
                    className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] py-2 pr-8 pl-9 text-sm text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:bg-white focus:outline-none"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[#71717A] hover:text-[#09090B]"
                      aria-label="Xóa tìm kiếm"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value as "all" | DevScreenStatus)}
                    className="rounded-xl border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#09090B] focus:border-[#18181B] focus:outline-none"
                  >
                    <option value="all">Mọi trạng thái</option>
                    <option value="done">Hoàn thiện</option>
                    <option value="partial">Cần bổ sung</option>
                    <option value="mock">Còn Mock / Local</option>
                    <option value="missing">Chưa làm</option>
                  </select>

                  <select
                    value={trackFilter}
                    onChange={(event) => setTrackFilter(event.target.value as TrackFilter)}
                    className="rounded-xl border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#09090B] focus:border-[#18181B] focus:outline-none"
                  >
                    <option value="all">Mọi đầu mục</option>
                    <option value="pending">Chỉ màn còn việc</option>
                    <option value="fe">Còn việc FE</option>
                    <option value="be">Còn việc BE</option>
                    <option value="cms">Còn việc CMS</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto border-t border-dashed border-[#E4E4E7] pt-3">
                {[
                  { id: "all" as const, label: `Tất cả (${DEV_SCREENS.length})` },
                  ...AREA_ORDER.map((area) => ({
                    id: area,
                    label: `${DEV_AREAS[area].short} (${DEV_SCREENS.filter((s) => s.area === area).length})`,
                  })),
                ].map((tab) => {
                  const active = areaFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setAreaFilter(tab.id)}
                      className={cn(
                        "cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                        active
                          ? "bg-[#18181B] text-white"
                          : "border border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B]"
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredByArea.length === 0 ? (
              <div className="rounded-xl border border-[#E4E4E7] bg-white p-10 text-center text-sm text-[#71717A]">
                Không tìm thấy màn hình nào khớp bộ lọc hiện tại.
              </div>
            ) : (
              filteredByArea.map(({ area, items }) => {
                const doneCount = items.filter((s) => s.status === "done").length;
                return (
                  <div key={area} className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                      <h2 className="text-body font-semibold text-[#09090B]">{DEV_AREAS[area].label}</h2>
                      <span className="font-mono text-xs text-[#71717A] tabular-nums">
                        {doneCount}/{items.length} hoàn thiện
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {items.map((screen) => {
                        const statusMeta = DEV_STATUS_META[screen.status];
                        const flatWork = flattenScreenWork(screen);
                        const openItems = flatWork.filter((item) => !isWorkDone(item));
                        const doneCountTotal = flatWork.length - openItems.length;
                        const hasNote = Boolean(state.notes[screen.id]?.trim());

                        return (
                          <article
                            key={screen.id}
                            onClick={() => setActiveScreenId(screen.id)}
                            className="flex cursor-pointer flex-col gap-3 rounded-xl border border-[#E4E4E7] bg-white p-4 shadow-2xs transition-colors hover:border-[#A1A1AA]"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 text-xs text-[#71717A]">
                                  <span>{screen.group}</span>
                                  {hasNote && (
                                    <span className="rounded bg-[#F4F4F5] px-1.5 py-0.5 text-2xs font-medium text-[#18181B]">
                                      Có ghi chú
                                    </span>
                                  )}
                                </div>
                                <h3 className="mt-0.5 truncate text-body font-semibold text-[#09090B]">
                                  {screen.name}
                                </h3>
                                <p className="mt-0.5 truncate font-mono text-2xs text-[#71717A]">{screen.route}</p>
                              </div>

                              <span
                                className={cn(
                                  "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-2xs font-medium",
                                  statusMeta.badgeClass
                                )}
                              >
                                <span className={cn("h-1.5 w-1.5 rounded-full", statusMeta.dotClass)} />
                                {statusMeta.label}
                              </span>
                            </div>

                            <p className="text-sm leading-relaxed text-[#27272A]">{screen.summary}</p>

                            <ul className="space-y-1 text-xs text-[#52525B]">
                              {screen.features.map((feature) => (
                                <li key={feature} className="flex items-start gap-2">
                                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#71717A]" />
                                  <span>{feature}</span>
                                </li>
                              ))}
                            </ul>

                            {/* Tóm tắt FE / BE / CMS (xong & còn) */}
                            <div className="mt-auto space-y-2 border-t border-dashed border-[#E4E4E7] pt-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {TRACKS.map((track) => {
                                    const totalTrack = screen.work[track].length;
                                    if (totalTrack === 0) return null;
                                    const doneTrack = countDoneOf(screen, track);
                                    const openTrack = totalTrack - doneTrack;
                                    const trackMeta = DEV_TRACK_META[track];
                                    return (
                                      <span
                                        key={track}
                                        className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-mono text-2xs tabular-nums"
                                      >
                                        <span className={cn("h-1.5 w-1.5 rounded-full", trackMeta.dotClass)} />
                                        <span className="font-semibold text-[#18181B]">{trackMeta.label}</span>
                                        <span className="text-emerald-700">✓{doneTrack}</span>
                                        {openTrack > 0 && <span className="text-amber-700">/{openTrack} còn</span>}
                                      </span>
                                    );
                                  })}
                                </div>
                                <span className="text-xs font-medium text-[#18181B]">Chi tiết →</span>
                              </div>

                              {openItems.length > 0 ? (
                                <div
                                  className="space-y-1.5"
                                  onClick={(event) => event.stopPropagation()}
                                >
                                  {openItems.slice(0, 2).map((todoItem) => (
                                    <label
                                      key={todoItem.id}
                                      className="flex cursor-pointer items-start gap-2 text-xs text-[#27272A]"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={Boolean(state.checked[todoItem.id])}
                                        onChange={() => toggleTodo(todoItem.id)}
                                        className="mt-0.5 h-3.5 w-3.5 shrink-0 cursor-pointer accent-[#18181B]"
                                      />
                                      <span className="min-w-0 leading-relaxed">
                                        <span
                                          className={cn(
                                            "mr-1 font-mono font-semibold",
                                            DEV_TRACK_META[todoItem.track].textClass
                                          )}
                                        >
                                          [{DEV_TRACK_META[todoItem.track].label}]
                                        </span>
                                        {todoItem.text}
                                      </span>
                                    </label>
                                  ))}
                                  {openItems.length > 2 && (
                                    <p className="pl-5 text-2xs text-[#71717A]">
                                      + {openItems.length - 2} đầu việc cần làm khác...
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5 text-xs text-emerald-700">
                                  <CheckCircle2 size={14} className="shrink-0" />
                                  <span>Đã hoàn thành ổn thỏa {doneCountTotal} đầu mục kỹ thuật</span>
                                </div>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </section>
        )}

        {/* TAB 2: CÔNG VIỆC CHIA FE · BE · CMS (CẦN LÀM + ĐÃ HOÀN THÀNH) */}
        {view === "backlog" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E4E7] bg-white p-4 shadow-2xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: "open" as const, label: `Cần làm (${stats.openWork})` },
                  { id: "done" as const, label: `Đã hoàn thành (${stats.doneWork})` },
                  { id: "all" as const, label: `Tất cả (${stats.totalWork})` },
                ].map((item) => {
                  const active = backlogStatus === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setBacklogStatus(item.id)}
                      className={cn(
                        "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                        active
                          ? "bg-[#18181B] text-white"
                          : "border border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B]"
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={backlogPriority}
                  onChange={(event) => setBacklogPriority(event.target.value as "all" | DevPriority)}
                  className="rounded-xl border border-[#E4E4E7] bg-white px-3 py-1.5 text-sm text-[#09090B]"
                >
                  <option value="all">Mọi mức ưu tiên</option>
                  <option value="high">Ưu tiên Cao</option>
                  <option value="medium">Ưu tiên Trung bình</option>
                  <option value="low">Ưu tiên Thấp</option>
                </select>

                <select
                  value={backlogArea}
                  onChange={(event) => setBacklogArea(event.target.value as "all" | DevArea)}
                  className="rounded-xl border border-[#E4E4E7] bg-white px-3 py-1.5 text-sm text-[#09090B]"
                >
                  <option value="all">Mọi khu vực</option>
                  {AREA_ORDER.map((area) => (
                    <option key={area} value={area}>
                      {DEV_AREAS[area].short}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
              {backlogByTrack.map(({ track, items }) => {
                const trackMeta = DEV_TRACK_META[track];
                return (
                  <div
                    key={track}
                    className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white shadow-2xs"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-dashed border-[#E4E4E7] px-4 py-3.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", trackMeta.dotClass)} />
                        <h2 className="truncate text-body font-semibold text-[#09090B]">{trackMeta.title}</h2>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-[#71717A] tabular-nums">
                        {items.length} mục
                      </span>
                    </div>

                    <div className="divide-y divide-dashed divide-[#E4E4E7]">
                      {items.length === 0 ? (
                        <div className="p-6 text-center text-xs text-[#71717A]">
                          Không có đầu mục nào khớp bộ lọc.
                        </div>
                      ) : (
                        items.map((item) => {
                          if (item.completed) {
                            return (
                              <div key={item.id} className="flex items-start gap-2.5 bg-emerald-50/20 p-3.5">
                                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                                <div className="min-w-0 flex-1 space-y-1.5">
                                  <p className="text-sm leading-relaxed text-[#27272A]">{item.text}</p>
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setActiveScreenId(item.screenId)}
                                      className="cursor-pointer truncate text-left text-xs font-medium text-[#52525B] underline underline-offset-2 hover:text-[#09090B]"
                                    >
                                      {item.screenName}
                                    </button>
                                    <span className="text-2xs font-medium text-emerald-700">Đã xong</span>
                                  </div>
                                </div>
                              </div>
                            );
                          }

                          const isChecked = Boolean(state.checked[item.id]);
                          const priorityMeta = DEV_PRIORITY_META[item.priority ?? "medium"];
                          return (
                            <div
                              key={item.id}
                              className={cn(
                                "flex items-start gap-2.5 p-3.5 transition-opacity",
                                isChecked && "opacity-60"
                              )}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleTodo(item.id)}
                                className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#18181B]"
                              />
                              <div className="min-w-0 flex-1 space-y-1.5">
                                <p
                                  className={cn(
                                    "text-sm leading-relaxed text-[#18181B]",
                                    isChecked && "text-[#71717A] line-through"
                                  )}
                                >
                                  {item.text}
                                </p>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setActiveScreenId(item.screenId)}
                                    className="cursor-pointer truncate text-left text-xs font-medium text-[#52525B] underline underline-offset-2 hover:text-[#09090B]"
                                  >
                                    {item.screenName}
                                  </button>
                                  <span
                                    className={cn(
                                      "inline-flex items-center gap-1 text-2xs font-medium",
                                      priorityMeta.textClass
                                    )}
                                  >
                                    <span className={cn("h-1.5 w-1.5 rounded-full", priorityMeta.dotClass)} />
                                    {priorityMeta.label}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 3: TỔNG QUAN TIẾN ĐỘ */}
        {view === "summary" && (
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-2xs">
              <h2 className="mb-3 text-body font-semibold text-[#09090B]">Tiến độ theo Khu vực</h2>
              <div className="divide-y divide-dashed divide-[#E4E4E7]">
                {AREA_ORDER.map((area) => {
                  const list = DEV_SCREENS.filter((s) => s.area === area);
                  const done = list.filter((s) => s.status === "done").length;
                  const partial = list.filter((s) => s.status === "partial").length;
                  const mock = list.filter((s) => s.status === "mock").length;
                  const missing = list.filter((s) => s.status === "missing").length;
                  const pct = Math.round((done / list.length) * 100);
                  return (
                    <div key={area} className="space-y-2 py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-[#09090B]">{DEV_AREAS[area].label}</span>
                        <span className="font-mono text-xs text-[#71717A] tabular-nums">
                          {done}/{list.length} ({pct}%)
                        </span>
                      </div>
                      <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#F4F4F5]">
                        <div className="bg-emerald-500" style={{ width: `${(done / list.length) * 100}%` }} />
                        <div className="bg-amber-500" style={{ width: `${(partial / list.length) * 100}%` }} />
                        <div className="bg-violet-500" style={{ width: `${(mock / list.length) * 100}%` }} />
                        <div className="bg-rose-500" style={{ width: `${(missing / list.length) * 100}%` }} />
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-2xs text-[#71717A]">
                        <span>Hoàn thiện: {done}</span>
                        <span>Cần bổ sung: {partial}</span>
                        <span>Mock/Local: {mock}</span>
                        <span>Chưa làm: {missing}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-2xs">
              <h2 className="mb-3 text-body font-semibold text-[#09090B]">
                Tỷ lệ hoàn thành theo FE · BE · CMS
              </h2>
              <div className="divide-y divide-dashed divide-[#E4E4E7]">
                {TRACKS.map((track) => {
                  const list = DEV_ALL_WORK.filter((t) => t.track === track);
                  const doneCount = list.filter((t) => t.completed || state.checked[t.id]).length;
                  const openCount = list.length - doneCount;
                  const highOpen = list.filter(
                    (t) => !t.completed && !state.checked[t.id] && t.priority === "high"
                  ).length;
                  const pct = list.length ? Math.round((doneCount / list.length) * 100) : 100;
                  const meta = DEV_TRACK_META[track];
                  return (
                    <div key={track} className="space-y-2 py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2 font-medium text-[#09090B]">
                          <span className={cn("h-2 w-2 rounded-full", meta.dotClass)} />
                          {meta.title}
                        </span>
                        <span className="font-mono text-xs text-[#71717A] tabular-nums">
                          {doneCount}/{list.length} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#F4F4F5]">
                        <div className={cn("h-full", meta.barClass)} style={{ width: `${pct}%` }} />
                      </div>
                      <div className="text-2xs text-[#71717A]">
                        Đã hoàn thành: {doneCount} · Còn cần làm: {openCount} · Ưu tiên Cao:{" "}
                        <strong className="font-semibold text-[#09090B]">{highOpen}</strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-2xs md:col-span-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-body font-semibold text-[#09090B]">
                  Ưu tiên Cao cần xử lý trước ({highPriorityOpen.length})
                </h2>
                <span className="text-xs text-[#71717A]">Tích trực tiếp để cập nhật tiến độ</span>
              </div>

              {highPriorityOpen.length === 0 ? (
                <p className="text-sm text-[#71717A]">Đã hoàn thành toàn bộ đầu việc ưu tiên Cao.</p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {highPriorityOpen.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start gap-2.5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(state.checked[item.id])}
                        onChange={() => toggleTodo(item.id)}
                        className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#18181B]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm leading-relaxed text-[#18181B]">
                          <span
                            className={cn("mr-1 font-mono text-xs font-semibold", DEV_TRACK_META[item.track].textClass)}
                          >
                            [{DEV_TRACK_META[item.track].label}]
                          </span>
                          {item.text}
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveScreenId(item.screenId)}
                          className="mt-1 cursor-pointer text-xs font-medium text-[#52525B] underline underline-offset-2 hover:text-[#09090B]"
                        >
                          {item.screenName} →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      <DevScreenDetailDrawer
        screen={activeScreen}
        checked={state.checked}
        note={activeScreen ? state.notes[activeScreen.id] ?? "" : ""}
        onToggleTodo={toggleTodo}
        onChangeNote={setNote}
        onClose={() => setActiveScreenId(null)}
      />
    </div>
  );
}
