import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();
type State = ApiResponse<typeof api, "getState">;
type Show = State["shows"][number];
type Watch = State["watches"][number];
type Kind = "artist" | "show" | "watch" | "venue" | "collection";
type Tab = "shows" | "watches" | "artists" | "venues" | "collections";

const SHOW_STATUS: Record<Show["status"], string> = {
  want: "想看", grabbing: "待抢票", bought: "已购票", watched: "已看", missed: "错过",
};
const WATCH_STATUS: Record<Watch["status"], string> = {
  watching: "盯票中", bought: "已入手", given_up: "已放弃",
};
const KIND_TAB: Record<Kind, Tab> = {
  show: "shows", watch: "watches", artist: "artists", venue: "venues", collection: "collections",
};
const ADD_LABEL: Record<Tab, string> = {
  shows: "添加演出", watches: "添加盯票", artists: "关注艺人", venues: "添加场地", collections: "添加收藏",
};
const TAB_KIND: Record<Tab, Kind> = {
  shows: "show", watches: "watch", artists: "artist", venues: "venue", collections: "collection",
};

const inputCls =
  "w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]";
const btnPrimary =
  "rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-white active:opacity-80 disabled:opacity-50";
const btnGhost =
  "rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] active:opacity-70";
const btnSmall =
  "rounded-full border border-[var(--border)] px-3 py-1 text-sm text-[var(--dim)] active:opacity-70";

function parseLocal(s: string): Date | null {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}
function fmtDT(s: string): string {
  const d = parseLocal(s);
  if (!d) return s;
  const wd = d.toLocaleDateString("zh-CN", { weekday: "short" });
  const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return `${d.getMonth() + 1}月${d.getDate()}日 ${wd} ${hm}`;
}
function daysUntil(s: string): number | null {
  const d = parseLocal(s);
  if (!d) return null;
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  return Math.round((start(d) - start(new Date())) / 86400000);
}
function countdownText(s: string): string {
  const n = daysUntil(s);
  if (n === null) return "";
  if (n === 0) return "就是今天";
  if (n === 1) return "明天";
  if (n > 1) return `还有 ${n} 天`;
  return `${-n} 天前`;
}
function money(n: number | null): string {
  if (n === null) return "—";
  return `¥${Number.isInteger(n) ? n : n.toFixed(2)}`;
}
function Stars({ value, label }: { value: number; label: string }) {
  if (value <= 0) return null;
  return (
    <span aria-label={`${label} ${value} 星`} className="text-[var(--amber)]">
      {"★".repeat(value)}
      <span className="opacity-30">{"★".repeat(5 - value)}</span>
    </span>
  );
}
function ExtLink({ url, text }: { url: string; text: string }) {
  if (!/^https?:\/\//i.test(url)) return null;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="font-medium text-[var(--cyan)] underline underline-offset-2">
      {text} ↗
    </a>
  );
}
function Badge({ text, tone }: { text: string; tone: "pink" | "cyan" | "amber" | "green" | "dim" }) {
  const colors = {
    pink: "bg-[#ff4d8d]/15 text-[var(--accent)]",
    cyan: "bg-[#35d5f2]/15 text-[var(--cyan)]",
    amber: "bg-[#ffc24b]/20 text-[var(--amber)]",
    green: "bg-[#3ddc97]/15 text-[var(--green)]",
    dim: "bg-[var(--surface2)] text-[var(--dim)]",
  } as const;
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${colors[tone]}`}>{text}</span>;
}

type FieldDef = {
  key: string; label: string; type?: string; half?: boolean;
  options?: [string, string][]; placeholder?: string; props?: object;
};
const FORM_FIELDS: Record<Kind, FieldDef[]> = {
  artist: [
    { key: "name", label: "艺人名字 *", placeholder: "如：某某乐队", props: FIELDS.saveArtist.name },
    { key: "category", label: "类型", half: true, type: "select", options: [["歌手", "歌手"], ["乐队", "乐队"], ["偶像团体", "偶像团体"], ["演员", "演员"], ["其他", "其他"]] },
    { key: "priority", label: "本命度（1–5）", half: true, type: "number", props: FIELDS.saveArtist.priority },
    { key: "link", label: "官方主页 / 票务链接", placeholder: "https://…", props: FIELDS.saveArtist.link },
    { key: "note", label: "备注", type: "textarea", placeholder: "应援色、粉丝名、想看的城市…", props: FIELDS.saveArtist.note },
  ],
  show: [
    { key: "title", label: "演出名称 *", placeholder: "如：2027 巡回演唱会 · 上海站", props: FIELDS.saveShow.title },
    { key: "artist", label: "艺人", half: true, props: FIELDS.saveShow.artist },
    { key: "status", label: "状态", half: true, type: "select", options: Object.entries(SHOW_STATUS) as [string, string][] },
    { key: "showAt", label: "开演时间", half: true, type: "datetime-local" },
    { key: "saleAt", label: "开票时间", half: true, type: "datetime-local" },
    { key: "city", label: "城市", half: true, props: FIELDS.saveShow.city },
    { key: "venue", label: "场馆", half: true, props: FIELDS.saveShow.venue },
    { key: "priceText", label: "票价档位", half: true, placeholder: "如：380 / 580 / 880", props: FIELDS.saveShow.priceText },
    { key: "seat", label: "座位", half: true, placeholder: "如：看台 305 区 12 排", props: FIELDS.saveShow.seat },
    { key: "note", label: "备注", type: "textarea", placeholder: "抢票平台、同行朋友、交通住宿…", props: FIELDS.saveShow.note },
  ],
  watch: [
    { key: "title", label: "盯票名称 *", placeholder: "如：上海站内场票（转售）", props: FIELDS.saveWatch.title },
    { key: "platform", label: "平台 / 渠道", half: true, placeholder: "如：大麦转售、闲鱼", props: FIELDS.saveWatch.platform },
    { key: "status", label: "状态", half: true, type: "select", options: Object.entries(WATCH_STATUS) as [string, string][] },
    { key: "targetPrice", label: "目标价（元）", half: true, type: "number", props: FIELDS.saveWatch.targetPrice },
    { key: "currentPrice", label: "最新观察价（元）", half: true, type: "number", props: FIELDS.saveWatch.currentPrice },
    { key: "link", label: "商品链接", placeholder: "https://…", props: FIELDS.saveWatch.link },
    { key: "note", label: "备注", type: "textarea", placeholder: "卖家、座位、验票方式，谨防诈骗…", props: FIELDS.saveWatch.note },
  ],
  venue: [
    { key: "name", label: "场地名称 *", placeholder: "如：梅赛德斯-奔驰文化中心", props: FIELDS.saveVenue.name },
    { key: "city", label: "城市", half: true, props: FIELDS.saveVenue.city },
    { key: "capacityText", label: "容量", half: true, placeholder: "如：约 1.8 万人", props: FIELDS.saveVenue.capacityText },
    { key: "rating", label: "体验评分（0–5）", half: true, type: "number", props: FIELDS.saveVenue.rating },
    { key: "bestZones", label: "推荐区域", placeholder: "如：看台正对舞台区、内场前排", props: FIELDS.saveVenue.bestZones },
    { key: "tips", label: "观演贴士", type: "textarea", placeholder: "音响、视线遮挡、安检、散场交通…", props: FIELDS.saveVenue.tips },
  ],
  collection: [
    { key: "name", label: "收藏名称 *", placeholder: "如：巡演限定应援棒", props: FIELDS.saveCollection.name },
    { key: "kind", label: "类型", half: true, type: "select", options: [["周边", "周边"], ["票根", "票根"], ["专辑", "专辑"], ["应援物", "应援物"], ["海报", "海报"], ["其他", "其他"]] },
    { key: "status", label: "状态", half: true, type: "select", options: [["owned", "已拥有"], ["wishlist", "心愿单"]] },
    { key: "artist", label: "关联艺人", half: true, props: FIELDS.saveCollection.artist },
    { key: "acquiredOn", label: "入手日期", half: true, type: "date" },
    { key: "price", label: "入手价（元）", half: true, type: "number", props: FIELDS.saveCollection.price },
    { key: "rating", label: "喜爱度（0–5）", half: true, type: "number", props: FIELDS.saveCollection.rating },
    { key: "note", label: "备注", type: "textarea", placeholder: "购买渠道、保存位置…", props: FIELDS.saveCollection.note },
  ],
};
const FORM_TITLE: Record<Kind, string> = {
  artist: "艺人", show: "演出", watch: "盯票", venue: "场地", collection: "收藏",
};
const REQUIRED_KEY: Record<Kind, string> = {
  artist: "name", show: "title", watch: "title", venue: "name", collection: "name",
};

export function App() {
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const [tab, setTab] = useState<Tab>("shows");
  const [search, setSearch] = useState("");
  const [showFilter, setShowFilter] = useState<string>("all");
  const [editing, setEditing] = useState<{ kind: Kind; id?: number } | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmKey, setConfirmKey] = useState("");
  const [expandedShow, setExpandedShow] = useState<number | null>(null);
  const [newCheckItem, setNewCheckItem] = useState("");
  const [quickPrice, setQuickPrice] = useState<Record<number, string>>({});

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const fail = (e: Error) => setNotice(`操作失败：${e.message}`);

  const save = useMutation({
    mutationFn: async (payload: { kind: Kind; data: Record<string, unknown> }) => {
      const d = payload.data;
      if (payload.kind === "artist") return api.saveArtist(d as never);
      if (payload.kind === "show") return api.saveShow(d as never);
      if (payload.kind === "watch") return api.saveWatch(d as never);
      if (payload.kind === "venue") return api.saveVenue(d as never);
      return api.saveCollection(d as never);
    },
    onSuccess: () => { setEditing(null); setNotice("已保存"); invalidate(); },
    onError: (e: Error) => setFormError(e.message),
  });
  const del = useMutation({
    mutationFn: (a: { kind: Kind; id: number }) => api.deleteRecord(a),
    onSuccess: () => { setConfirmKey(""); setNotice("已删除"); invalidate(); },
    onError: fail,
  });
  const saveChecklist = useMutation({
    mutationFn: (a: { id: number; checklist: { label: string; done: boolean }[] }) => api.updateChecklist(a),
    onSuccess: invalidate,
    onError: fail,
  });
  const quickWatch = useMutation({
    mutationFn: (w: Watch) => {
      const raw = (quickPrice[w.id] ?? "").trim();
      const price = raw === "" ? null : Number(raw);
      return api.saveWatch({
        id: w.id, title: w.title, platform: w.platform, targetPrice: w.targetPrice,
        currentPrice: price, link: w.link, status: w.status, note: w.note,
        checkedAt: new Date().toISOString(),
      });
    },
    onSuccess: (_r, w) => { setQuickPrice((p) => ({ ...p, [w.id]: "" })); setNotice("最新价已更新"); invalidate(); },
    onError: fail,
  });
  const setShowStatus = useMutation({
    mutationFn: (a: { show: Show; status: Show["status"] }) => {
      const { checklist: _c, ...rest } = a.show;
      return api.saveShow({ ...rest, status: a.status });
    },
    onSuccess: invalidate,
    onError: fail,
  });

  const data = state.data;
  const now = Date.now();
  const sortedShows = useMemo(() => {
    if (!data) return [];
    return [...data.shows].sort((a, b) => {
      const ta = parseLocal(a.showAt)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const tb = parseLocal(b.showAt)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });
  }, [data]);
  const nextShow = sortedShows.find(
    (s) => (parseLocal(s.showAt)?.getTime() ?? 0) >= now - 86400000 &&
      (s.status === "want" || s.status === "grabbing" || s.status === "bought"),
  );
  const nextSale = sortedShows
    .filter((s) => (parseLocal(s.saleAt)?.getTime() ?? 0) >= now && (s.status === "want" || s.status === "grabbing"))
    .sort((a, b) => (parseLocal(a.saleAt)?.getTime() ?? 0) - (parseLocal(b.saleAt)?.getTime() ?? 0))[0];

  function openForm(kind: Kind, record?: Record<string, unknown>) {
    const init: Record<string, string> = {};
    for (const f of FORM_FIELDS[kind]) {
      const v = record?.[f.key];
      init[f.key] = v === null || v === undefined ? "" : String(v);
    }
    if (!record) {
      if (kind === "artist") { init.category = "歌手"; init.priority = "3"; }
      if (kind === "show") init.status = "want";
      if (kind === "watch") init.status = "watching";
      if (kind === "venue") init.rating = "0";
      if (kind === "collection") { init.kind = "周边"; init.status = "owned"; init.rating = "0"; }
    }
    setValues(init);
    setFormError("");
    setEditing({ kind, id: typeof record?.id === "number" ? record.id : undefined });
  }

  function submitForm(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const reqKey = REQUIRED_KEY[editing.kind];
    if (!(values[reqKey] ?? "").trim()) {
      setFormError(`请填写${FORM_FIELDS[editing.kind].find((f) => f.key === reqKey)?.label.replace(" *", "") ?? "名称"}`);
      return;
    }
    const numOrNull = (k: string) => {
      const v = (values[k] ?? "").trim();
      return v === "" ? null : Number(v);
    };
    const intOr = (k: string, dflt: number) => {
      const v = Number(values[k]);
      return Number.isFinite(v) && (values[k] ?? "") !== "" ? Math.round(v) : dflt;
    };
    const base: Record<string, unknown> = { ...values };
    if (editing.id) base.id = editing.id;
    if (editing.kind === "artist") base.priority = intOr("priority", 3);
    if (editing.kind === "venue") base.rating = intOr("rating", 0);
    if (editing.kind === "collection") { base.rating = intOr("rating", 0); base.price = numOrNull("price"); }
    if (editing.kind === "watch") {
      base.targetPrice = numOrNull("targetPrice");
      base.currentPrice = numOrNull("currentPrice");
      base.checkedAt = base.currentPrice !== null ? new Date().toISOString() : "";
    }
    save.mutate({ kind: editing.kind, data: base });
  }

  const q = search.trim().toLowerCase();
  const match = (...parts: (string | null | undefined)[]) =>
    !q || parts.some((p) => (p ?? "").toLowerCase().includes(q));

  function deleteButtons(kind: Kind, id: number, name: string) {
    const key = `${kind}-${id}`;
    if (confirmKey === key) {
      return (
        <>
          <button type="button" className="rounded-full bg-red-500 px-3 py-1 text-sm font-bold text-white"
            aria-label={`确认删除${name}`} onClick={() => del.mutate({ kind, id })}>确认删除</button>
          <button type="button" className={btnSmall} onClick={() => setConfirmKey("")}>取消</button>
        </>
      );
    }
    return (
      <button type="button" className={btnSmall} aria-label={`删除${name}`} onClick={() => setConfirmKey(key)}>删除</button>
    );
  }

  if (state.isPending) {
    return (
      <div className="h-dvh-safe overflow-y-auto bg-[var(--bg)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <p className="px-4 py-16 text-center text-[var(--dim)]">正在调灯光…</p>
      </div>
    );
  }
  if (state.error || !data) {
    return (
      <div className="h-dvh-safe overflow-y-auto bg-[var(--bg)] px-4 py-16 text-center">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <p className="text-[var(--text)]">加载失败：{state.error ? String(state.error) : "未知错误"}</p>
        <button type="button" className={`${btnPrimary} mt-4`} onClick={() => state.refetch()}>重试</button>
      </div>
    );
  }

  const boughtCount = data.shows.filter((s) => s.status === "bought").length;
  const watchedCount = data.shows.filter((s) => s.status === "watched").length;
  const grabbingCount = data.shows.filter((s) => s.status === "grabbing" || s.status === "want").length;
  const owned = data.collections.filter((c) => c.status === "owned");
  const spent = owned.reduce((sum, c) => sum + (c.price ?? 0), 0);
  const reachedWatches = data.watches.filter(
    (w) => w.status === "watching" && w.targetPrice !== null && w.currentPrice !== null && w.currentPrice <= w.targetPrice,
  ).length;

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "shows", label: "日程", count: data.shows.length },
    { key: "watches", label: "盯票", count: data.watches.length },
    { key: "artists", label: "追星", count: data.artists.length },
    { key: "venues", label: "场地", count: data.venues.length },
    { key: "collections", label: "收藏", count: data.collections.length },
  ];

  const filteredShows = sortedShows.filter(
    (s) => (showFilter === "all" || s.status === showFilter) && match(s.title, s.artist, s.city, s.venue),
  );
  const filteredWatches = [...data.watches]
    .sort((a, b) => {
      const score = (w: Watch) =>
        (w.status === "watching" ? 0 : 2) +
        (w.targetPrice !== null && w.currentPrice !== null && w.currentPrice <= w.targetPrice ? -1 : 0);
      return score(a) - score(b);
    })
    .filter((w) => match(w.title, w.platform));
  const filteredArtists = [...data.artists]
    .sort((a, b) => b.priority - a.priority)
    .filter((a) => match(a.name, a.category));
  const filteredVenues = [...data.venues]
    .sort((a, b) => b.rating - a.rating)
    .filter((v) => match(v.name, v.city));
  const filteredCollections = [...data.collections]
    .sort((a, b) => (a.status === b.status ? b.acquiredOn.localeCompare(a.acquiredOn) : a.status === "owned" ? -1 : 1))
    .filter((c) => match(c.name, c.artist, c.kind));

  const emptyHint: Record<Tab, string> = {
    shows: "还没有演出记录。把想看的场次加进来，开票和开演倒计时会自动排好。",
    watches: "还没有盯票。记下目标价，每次刷到新价格更新一下，降到目标价会亮绿灯。",
    artists: "还没有关注的艺人。先把本命加进来，标记本命度。",
    venues: "还没有场地笔记。去过的好场馆记下推荐区域和贴士，下次抢票不迷路。",
    collections: "还没有收藏。周边、票根、专辑都记在这里，也能列心愿单。",
  };

  return (
    <div className="h-dvh-safe overflow-y-auto bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-3xl px-4 pb-32">
        {/* Hero: stage + next-show ticket */}
        <section className="relative mt-3 overflow-hidden rounded-3xl bg-[#17102b] text-white shadow-lg">
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 400 260" preserveAspectRatio="none" aria-hidden="true">
            <polygon points="40,0 110,0 200,260 60,260" fill="#ff4d8d" opacity="0.16" />
            <polygon points="290,0 360,0 340,260 200,260" fill="#35d5f2" opacity="0.14" />
            <polygon points="165,0 235,0 260,260 140,260" fill="#ffc24b" opacity="0.10" />
          </svg>
          <div className="relative px-5 pb-5 pt-4">
            <div className="flex justify-between" aria-hidden="true">
              {Array.from({ length: 14 }).map((_, i) => (
                <span key={i} className={`h-1.5 w-1.5 rounded-full ${i % 2 ? "bg-[#ffc24b]" : "bg-[#ff4d8d]"}`} />
              ))}
            </div>
            {nextShow ? (
              <>
                <p className="mt-4 text-sm font-bold tracking-widest text-[#ffc24b]">下一场 · {countdownText(nextShow.showAt)}</p>
                <div className="mt-3 flex overflow-hidden rounded-2xl bg-[#fff6e5] text-[#241638] shadow">
                  <div className="min-w-0 flex-1 px-4 py-4">
                    <h1 className="truncate text-xl font-extrabold leading-snug">{nextShow.title}</h1>
                    <p className="mt-1 text-sm text-[#6f6390]">
                      {[nextShow.artist, nextShow.city, nextShow.venue].filter(Boolean).join(" · ") || "地点待定"}
                    </p>
                    <p className="mt-2 text-sm font-semibold">
                      {nextShow.showAt ? fmtDT(nextShow.showAt) : "时间待定"}
                      {nextShow.seat ? ` · ${nextShow.seat}` : ""}
                    </p>
                    <p className="mt-1 text-sm">
                      <Badge text={SHOW_STATUS[nextShow.status]} tone={nextShow.status === "bought" ? "green" : "pink"} />
                      {nextShow.saleAt && nextShow.status !== "bought" && (
                        <span className="ml-2 text-[#6f6390]">开票 {fmtDT(nextShow.saleAt)}（{countdownText(nextShow.saleAt)}）</span>
                      )}
                    </p>
                  </div>
                  <div className="flex w-24 shrink-0 flex-col items-center justify-center border-l-2 border-dashed border-[#d8c9a8] px-2 py-4">
                    <span className="text-4xl font-extrabold tabular-nums text-[#e8327c]">
                      {Math.max(daysUntil(nextShow.showAt) ?? 0, 0)}
                    </span>
                    <span className="text-xs font-bold text-[#6f6390]">天后开演</span>
                    <div className="barcode mt-3 h-8 w-16 opacity-70" aria-hidden="true" />
                  </div>
                </div>
              </>
            ) : (
              <div className="py-6 text-center">
                <h1 className="text-2xl font-extrabold leading-snug">还没有下一场演出</h1>
                <p className="mx-auto mt-2 max-w-sm text-sm text-white/70">
                  把想看的演出和开票时间记下来，倒计时、盯票和观演清单都在这里陪你等开场。
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <button type="button" className={btnPrimary} onClick={() => openForm("show")}>添加演出</button>
                  <button type="button" className="rounded-full border border-white/40 px-5 py-2.5 font-bold text-white active:opacity-80"
                    onClick={() => openForm("artist")}>关注艺人</button>
                </div>
              </div>
            )}
            {nextSale && nextSale.id !== nextShow?.id && (
              <p className="mt-3 rounded-xl bg-white/10 px-3 py-2 text-sm">
                <span className="font-bold text-[#35d5f2]">即将开票</span>
                {" "}{nextSale.title} · {fmtDT(nextSale.saleAt)}（{countdownText(nextSale.saleAt)}）
              </p>
            )}
            {reachedWatches > 0 && (
              <button type="button" onClick={() => setTab("watches")}
                className="mt-3 block w-full rounded-xl bg-[#3ddc97]/20 px-3 py-2 text-left text-sm font-bold text-[#3ddc97]">
                有 {reachedWatches} 条盯票已降到目标价，去看看 →
              </button>
            )}
          </div>
        </section>

        {/* Stats */}
        <section className="mt-4 grid grid-cols-4 gap-2 text-center" aria-label="追星概览">
          {[
            { n: data.artists.length, label: "关注艺人" },
            { n: grabbingCount, label: "想看/待抢" },
            { n: boughtCount, label: "已购票" },
            { n: watchedCount, label: "已看场次" },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-1 py-3">
              <div className="text-2xl font-extrabold tabular-nums">{s.n}</div>
              <div className="mt-0.5 text-xs text-[var(--dim)]">{s.label}</div>
            </div>
          ))}
        </section>
        {owned.length > 0 && (
          <p className="mt-2 text-center text-sm text-[var(--dim)]">
            收藏 {owned.length} 件{spent > 0 ? ` · 累计入手 ${money(spent)}` : ""}
          </p>
        )}

        {notice && (
          <p role="status" className="mt-3 rounded-xl bg-[var(--surface2)] px-3 py-2 text-center text-sm text-[var(--dim)]">
            {notice}
            <button type="button" aria-label="关闭提示" className="ml-2 font-bold" onClick={() => setNotice("")}>✕</button>
          </p>
        )}

        {/* Tabs */}
        <nav className="mt-5 flex gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1" aria-label="功能页签">
          {tabs.map((t) => (
            <button key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => setTab(t.key)}
              className={`flex-1 rounded-full py-2 text-sm font-bold ${tab === t.key ? "bg-[var(--accent)] text-white" : "text-[var(--dim)]"}`}>
              {t.label}{t.count > 0 ? ` ${t.count}` : ""}
            </button>
          ))}
        </nav>

        <div className="mt-4 flex items-center gap-2">
          <input aria-label="搜索当前页签" placeholder="搜索…" value={search}
            onChange={(e) => setSearch(e.target.value)} className={`${inputCls} flex-1`} />
          <button type="button" className={`${btnPrimary} shrink-0`} onClick={() => openForm(TAB_KIND[tab])}>
            + {ADD_LABEL[tab]}
          </button>
        </div>

        {tab === "shows" && (
          <div className="mt-3 flex flex-wrap gap-2" aria-label="按状态筛选演出">
            {[["all", "全部"], ...Object.entries(SHOW_STATUS)].map(([k = "all", label = ""]) => (
              <button key={k} type="button" aria-pressed={showFilter === k} onClick={() => setShowFilter(k)}
                className={`rounded-full px-3 py-1.5 text-sm font-medium ${showFilter === k ? "bg-[var(--text)] text-[var(--bg)]" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>
                {label}
              </button>
            ))}
          </div>
        )}

        {/* Lists */}
        <section className="mt-4 space-y-3">
          {tab === "shows" && filteredShows.map((s) => {
            const doneCount = s.checklist.filter((c) => c.done).length;
            const expanded = expandedShow === s.id;
            return (
              <article key={s.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-extrabold leading-snug">{s.title}</h2>
                    <p className="mt-0.5 text-sm text-[var(--dim)]">
                      {[s.artist, s.city, s.venue].filter(Boolean).join(" · ") || "地点待定"}
                    </p>
                  </div>
                  <Badge text={SHOW_STATUS[s.status]}
                    tone={s.status === "bought" ? "green" : s.status === "grabbing" ? "amber" : s.status === "watched" ? "cyan" : s.status === "missed" ? "dim" : "pink"} />
                </div>
                <dl className="mt-3 space-y-1 text-sm">
                  {s.showAt && <div className="flex gap-2"><dt className="w-14 shrink-0 text-[var(--dim)]">开演</dt><dd className="font-semibold">{fmtDT(s.showAt)} · {countdownText(s.showAt)}</dd></div>}
                  {s.saleAt && <div className="flex gap-2"><dt className="w-14 shrink-0 text-[var(--dim)]">开票</dt><dd>{fmtDT(s.saleAt)} · {countdownText(s.saleAt)}</dd></div>}
                  {s.priceText && <div className="flex gap-2"><dt className="w-14 shrink-0 text-[var(--dim)]">票价</dt><dd>{s.priceText}</dd></div>}
                  {s.seat && <div className="flex gap-2"><dt className="w-14 shrink-0 text-[var(--dim)]">座位</dt><dd>{s.seat}</dd></div>}
                  {s.note && <div className="flex gap-2"><dt className="w-14 shrink-0 text-[var(--dim)]">备注</dt><dd className="whitespace-pre-wrap">{s.note}</dd></div>}
                </dl>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <label className="sr-only" htmlFor={`status-${s.id}`}>修改{s.title}状态</label>
                  <select id={`status-${s.id}`} value={s.status}
                    onChange={(e) => setShowStatus.mutate({ show: s, status: e.target.value as Show["status"] })}
                    className="rounded-full border border-[var(--border)] bg-[var(--surface2)] px-3 py-1 text-sm">
                    {Object.entries(SHOW_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <button type="button" className={btnSmall} aria-expanded={expanded}
                    onClick={() => setExpandedShow(expanded ? null : s.id)}>
                    观演清单 {doneCount}/{s.checklist.length} {expanded ? "▴" : "▾"}
                  </button>
                  <button type="button" className={btnSmall} onClick={() => openForm("show", { ...s })}>编辑</button>
                  {deleteButtons("show", s.id, s.title)}
                </div>
                {expanded && (
                  <div className="mt-3 rounded-xl bg-[var(--surface2)] p-3">
                    <ul className="space-y-1">
                      {s.checklist.map((item, i) => (
                        <li key={`${item.label}-${i}`}>
                          <label className="flex cursor-pointer items-center gap-2 py-1 text-sm">
                            <input type="checkbox" checked={item.done} className="h-5 w-5 accent-[#e8327c]"
                              aria-label={`清单：${item.label}`}
                              onChange={() => saveChecklist.mutate({
                                id: s.id,
                                checklist: s.checklist.map((c, j) => (j === i ? { ...c, done: !c.done } : c)),
                              })} />
                            <span className={item.done ? "text-[var(--dim)] line-through" : ""}>{item.label}</span>
                          </label>
                        </li>
                      ))}
                      {s.checklist.length === 0 && <li className="text-sm text-[var(--dim)]">清单是空的，在下面加一项。</li>}
                    </ul>
                    <form className="mt-2 flex gap-2" onSubmit={(e) => {
                      e.preventDefault();
                      const label = newCheckItem.trim();
                      if (!label) return;
                      saveChecklist.mutate({ id: s.id, checklist: [...s.checklist, { label, done: false }] });
                      setNewCheckItem("");
                    }}>
                      <input aria-label="新增清单项" placeholder="加一项，如：带小风扇" value={newCheckItem}
                        onChange={(e) => setNewCheckItem(e.target.value)} className={`${inputCls} flex-1`} />
                      <button type="submit" className={btnGhost}>添加</button>
                    </form>
                  </div>
                )}
              </article>
            );
          })}

          {tab === "watches" && filteredWatches.map((w) => {
            const reached = w.targetPrice !== null && w.currentPrice !== null && w.currentPrice <= w.targetPrice;
            const diff = w.targetPrice !== null && w.currentPrice !== null ? w.currentPrice - w.targetPrice : null;
            return (
              <article key={w.id} className={`rounded-2xl border bg-[var(--surface)] p-4 ${reached && w.status === "watching" ? "border-[var(--green)]" : "border-[var(--border)]"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-extrabold leading-snug">{w.title}</h2>
                    <p className="mt-0.5 text-sm text-[var(--dim)]">{w.platform || "渠道未填"}</p>
                  </div>
                  {reached && w.status === "watching"
                    ? <Badge text="已达目标价" tone="green" />
                    : <Badge text={WATCH_STATUS[w.status]} tone={w.status === "watching" ? "amber" : "dim"} />}
                </div>
                <div className="mt-3 flex items-end gap-6">
                  <div>
                    <div className="text-xs text-[var(--dim)]">最新价</div>
                    <div className={`text-2xl font-extrabold tabular-nums ${reached ? "text-[var(--green)]" : ""}`}>{money(w.currentPrice)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[var(--dim)]">目标价</div>
                    <div className="text-lg font-bold tabular-nums">{money(w.targetPrice)}</div>
                  </div>
                  {diff !== null && (
                    <div className="pb-0.5 text-sm text-[var(--dim)]">
                      {diff > 0 ? `还差 ${money(diff)}` : diff < 0 ? `低于目标 ${money(-diff)}` : "正好达标"}
                    </div>
                  )}
                </div>
                {w.checkedAt && <p className="mt-1 text-xs text-[var(--dim)]">上次更新 {fmtDT(w.checkedAt)}</p>}
                {w.note && <p className="mt-2 whitespace-pre-wrap text-sm">{w.note}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input aria-label={`更新${w.title}最新价`} type="number" inputMode="decimal" {...FIELDS.saveWatch.currentPrice}
                    placeholder="最新价" value={quickPrice[w.id] ?? ""}
                    onChange={(e) => setQuickPrice((p) => ({ ...p, [w.id]: e.target.value }))}
                    className="w-28 rounded-full border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-sm" />
                  <button type="button" className={btnSmall} disabled={quickWatch.isPending}
                    onClick={() => quickWatch.mutate(w)}>更新价格</button>
                  <ExtLink url={w.link} text="去看看" />
                  <button type="button" className={btnSmall} onClick={() => openForm("watch", { ...w })}>编辑</button>
                  {deleteButtons("watch", w.id, w.title)}
                </div>
              </article>
            );
          })}

          {tab === "artists" && filteredArtists.map((a) => (
            <article key={a.id} className="flex gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#ff4d8d] to-[#7b4dff] text-lg font-extrabold text-white">
                {a.name.slice(0, 1)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-extrabold">{a.name}</h2>
                  <Badge text={a.category} tone="cyan" />
                  <Stars value={a.priority} label="本命度" />
                </div>
                {a.note && <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--dim)]">{a.note}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <ExtLink url={a.link} text="官方主页" />
                  <button type="button" className={btnSmall}
                    onClick={() => { openForm("show"); setValues((v) => ({ ...v, artist: a.name })); }}>
                    + 为 TA 加演出
                  </button>
                  <button type="button" className={btnSmall} onClick={() => openForm("artist", { ...a })}>编辑</button>
                  {deleteButtons("artist", a.id, a.name)}
                </div>
              </div>
            </article>
          ))}

          {tab === "venues" && filteredVenues.map((v) => (
            <article key={v.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-extrabold">{v.name}</h2>
                {v.city && <Badge text={v.city} tone="cyan" />}
                <Stars value={v.rating} label="体验评分" />
              </div>
              <dl className="mt-2 space-y-1 text-sm">
                {v.capacityText && <div className="flex gap-2"><dt className="w-16 shrink-0 text-[var(--dim)]">容量</dt><dd>{v.capacityText}</dd></div>}
                {v.bestZones && <div className="flex gap-2"><dt className="w-16 shrink-0 text-[var(--dim)]">推荐区</dt><dd>{v.bestZones}</dd></div>}
                {v.tips && <div className="flex gap-2"><dt className="w-16 shrink-0 text-[var(--dim)]">贴士</dt><dd className="whitespace-pre-wrap">{v.tips}</dd></div>}
              </dl>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={btnSmall} onClick={() => openForm("venue", { ...v })}>编辑</button>
                {deleteButtons("venue", v.id, v.name)}
              </div>
            </article>
          ))}

          {tab === "collections" && filteredCollections.map((c) => (
            <article key={c.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-extrabold leading-snug">{c.name}</h2>
                  <p className="mt-0.5 text-sm text-[var(--dim)]">
                    {[c.kind, c.artist, c.acquiredOn].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="text-right">
                  <Badge text={c.status === "owned" ? "已拥有" : "心愿单"} tone={c.status === "owned" ? "pink" : "amber"} />
                  {c.price !== null && <div className="mt-1 font-bold tabular-nums">{money(c.price)}</div>}
                </div>
              </div>
              <div className="mt-1"><Stars value={c.rating} label="喜爱度" /></div>
              {c.note && <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--dim)]">{c.note}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={btnSmall} onClick={() => openForm("collection", { ...c })}>编辑</button>
                {deleteButtons("collection", c.id, c.name)}
              </div>
            </article>
          ))}

          {((tab === "shows" && filteredShows.length === 0) ||
            (tab === "watches" && filteredWatches.length === 0) ||
            (tab === "artists" && filteredArtists.length === 0) ||
            (tab === "venues" && filteredVenues.length === 0) ||
            (tab === "collections" && filteredCollections.length === 0)) && (
            <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-5 py-10 text-center">
              <p className="mx-auto max-w-sm text-sm leading-relaxed text-[var(--dim)]">
                {q || (tab === "shows" && showFilter !== "all") ? "没有符合条件的记录，换个关键词或筛选试试。" : emptyHint[tab]}
              </p>
              {!q && (
                <button type="button" className={`${btnPrimary} mt-4`} onClick={() => openForm(TAB_KIND[tab])}>
                  + {ADD_LABEL[tab]}
                </button>
              )}
            </div>
          )}
        </section>

        <p className="mt-8 text-center text-xs leading-relaxed text-[var(--dim)]">
          转售票请走平台担保交易，核对座位与实名信息，谨防诈骗。
        </p>
      </main>

      {/* Form sheet */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/60 sm:items-center sm:justify-center"
          role="dialog" aria-modal="true" aria-label={`${editing.id ? "编辑" : "添加"}${FORM_TITLE[editing.kind]}`}>
          <form onSubmit={submitForm}
            className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-[var(--surface)] px-5 pb-safe pt-5 sm:max-w-lg sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">{editing.id ? "编辑" : "添加"}{FORM_TITLE[editing.kind]}</h2>
              <button type="button" aria-label="关闭表单" className={btnSmall} onClick={() => setEditing(null)}>✕ 关闭</button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 pb-5">
              {FORM_FIELDS[editing.kind].map((f) => (
                <div key={f.key} className={f.half ? "" : "col-span-2"}>
                  <label htmlFor={`field-${f.key}`} className="mb-1 block text-sm font-medium text-[var(--dim)]">{f.label}</label>
                  {f.type === "select" ? (
                    <select id={`field-${f.key}`} value={values[f.key] ?? ""}
                      onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} className={inputCls}>
                      {(f.options ?? []).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                    </select>
                  ) : f.type === "textarea" ? (
                    <textarea id={`field-${f.key}`} rows={3} placeholder={f.placeholder} {...(f.props ?? {})}
                      value={values[f.key] ?? ""}
                      onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} className={inputCls} />
                  ) : (
                    <input id={`field-${f.key}`} type={f.type ?? "text"} placeholder={f.placeholder} {...(f.props ?? {})}
                      value={values[f.key] ?? ""}
                      onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} className={inputCls} />
                  )}
                </div>
              ))}
              {formError && <p role="alert" className="col-span-2 text-sm font-medium text-red-500">{formError}</p>}
              <div className="col-span-2 flex gap-3">
                <button type="submit" className={`${btnPrimary} flex-1`} disabled={save.isPending}>
                  {save.isPending ? "保存中…" : "保存"}
                </button>
                <button type="button" className={btnGhost} onClick={() => setEditing(null)}>取消</button>
              </div>
              {editing.id && (
                <p className="col-span-2 text-center text-xs text-[var(--dim)]">
                  当前在「{tabs.find((t) => t.key === KIND_TAB[editing.kind])?.label}」页签中编辑
                </p>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
