import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { asc, eq } from "drizzle-orm";
import * as schema from "./schema";

const ok = z.object({ ok: z.literal(true), id: z.number() });
const checklistItem = z.object({ label: z.string().max(80), done: z.boolean() });
const DEFAULT_CHECKLIST = ["身份证 / 电子票", "充电宝", "应援棒 / 手幅", "润喉糖", "纸巾", "提前查好往返交通"].map(
  (label) => ({ label, done: false }),
);

function parseChecklist(raw: string): { label: string; done: boolean }[] {
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v
      .filter((i): i is { label: string; done: boolean } =>
        typeof i === "object" && i !== null && typeof (i as { label?: unknown }).label === "string")
      .map((i) => ({ label: i.label, done: Boolean(i.done) }));
  } catch {
    return [];
  }
}

const artistRow = z.object({
  id: z.number(), name: z.string(), category: z.string(), priority: z.number(),
  note: z.string(), link: z.string(),
});
const showRow = z.object({
  id: z.number(), artist: z.string(), title: z.string(), city: z.string(), venue: z.string(),
  showAt: z.string(), saleAt: z.string(), priceText: z.string(),
  status: z.enum(["want", "grabbing", "bought", "watched", "missed"]),
  seat: z.string(), note: z.string(), checklist: z.array(checklistItem),
});
const watchRow = z.object({
  id: z.number(), title: z.string(), platform: z.string(),
  targetPrice: z.number().nullable(), currentPrice: z.number().nullable(),
  link: z.string(), status: z.enum(["watching", "bought", "given_up"]),
  note: z.string(), checkedAt: z.string(),
});
const venueRow = z.object({
  id: z.number(), name: z.string(), city: z.string(), capacityText: z.string(),
  bestZones: z.string(), tips: z.string(), rating: z.number(),
});
const collectionRow = z.object({
  id: z.number(), name: z.string(), kind: z.string(), artist: z.string(),
  acquiredOn: z.string(), price: z.number().nullable(), rating: z.number(),
  status: z.enum(["owned", "wishlist"]), note: z.string(),
});

const str = (max: number) => z.string().trim().max(max).default("");
const price = z.number().min(0).max(10000000).nullable().default(null);

export const Actions = {
  getState: defineAction({
    description: "读取全部艺人、演出、盯票、场地与收藏记录。",
    request: z.object({}),
    response: z.object({
      artists: z.array(artistRow), shows: z.array(showRow), watches: z.array(watchRow),
      venues: z.array(venueRow), collections: z.array(collectionRow),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const [artists, shows, watches, venues, collections] = await Promise.all([
        db.select().from(schema.artists).orderBy(asc(schema.artists.id)),
        db.select().from(schema.shows).orderBy(asc(schema.shows.id)),
        db.select().from(schema.watches).orderBy(asc(schema.watches.id)),
        db.select().from(schema.venues).orderBy(asc(schema.venues.id)),
        db.select().from(schema.collections).orderBy(asc(schema.collections.id)),
      ]);
      return {
        artists: artists.map(({ createdAt: _c, ...r }) => r),
        shows: shows.map(({ createdAt: _c, checklist, ...r }) => ({ ...r, checklist: parseChecklist(checklist) })),
        watches: watches.map(({ createdAt: _c, ...r }) => r),
        venues: venues.map(({ createdAt: _c, ...r }) => r),
        collections: collections.map(({ createdAt: _c, ...r }) => r),
      };
    },
  }),

  saveArtist: defineAction({
    description: "新增或更新一位关注的艺人。",
    request: z.object({
      id: z.number().int().positive().optional(),
      name: z.string().trim().min(1, "请填写艺人名字").max(60),
      category: str(30), priority: z.number().int().min(1).max(5).default(3),
      note: str(500), link: str(500),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) {
        await db.update(schema.artists).set(values).where(eq(schema.artists.id, id));
        ctx.invalidateQueries();
        return { ok: true, id };
      }
      const [row] = await db.insert(schema.artists).values(values).returning({ id: schema.artists.id });
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),

  saveShow: defineAction({
    description: "新增或更新一场演出（含开票时间、状态与座位）。",
    request: z.object({
      id: z.number().int().positive().optional(),
      artist: str(60),
      title: z.string().trim().min(1, "请填写演出名称").max(120),
      city: str(40), venue: str(80), showAt: str(30), saleAt: str(30),
      priceText: str(80),
      status: z.enum(["want", "grabbing", "bought", "watched", "missed"]).default("want"),
      seat: str(80), note: str(800),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) {
        await db.update(schema.shows).set(values).where(eq(schema.shows.id, id));
        ctx.invalidateQueries();
        return { ok: true, id };
      }
      const [row] = await db.insert(schema.shows)
        .values({ ...values, checklist: JSON.stringify(DEFAULT_CHECKLIST) })
        .returning({ id: schema.shows.id });
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),

  updateChecklist: defineAction({
    description: "更新某场演出的观演清单勾选状态。",
    request: z.object({ id: z.number().int().positive(), checklist: z.array(checklistItem).max(40) }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.update(schema.shows)
        .set({ checklist: JSON.stringify(args.checklist) })
        .where(eq(schema.shows.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, id: args.id };
    },
  }),

  saveWatch: defineAction({
    description: "新增或更新一条转售盯票记录（目标价与最新观察价）。",
    request: z.object({
      id: z.number().int().positive().optional(),
      title: z.string().trim().min(1, "请填写盯票名称").max(120),
      platform: str(60), targetPrice: price, currentPrice: price,
      link: str(500),
      status: z.enum(["watching", "bought", "given_up"]).default("watching"),
      note: str(500), checkedAt: str(30),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) {
        await db.update(schema.watches).set(values).where(eq(schema.watches.id, id));
        ctx.invalidateQueries();
        return { ok: true, id };
      }
      const [row] = await db.insert(schema.watches).values(values).returning({ id: schema.watches.id });
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),

  saveVenue: defineAction({
    description: "新增或更新一个场地的座位与观演笔记。",
    request: z.object({
      id: z.number().int().positive().optional(),
      name: z.string().trim().min(1, "请填写场地名称").max(80),
      city: str(40), capacityText: str(60), bestZones: str(200),
      tips: str(800), rating: z.number().int().min(0).max(5).default(0),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) {
        await db.update(schema.venues).set(values).where(eq(schema.venues.id, id));
        ctx.invalidateQueries();
        return { ok: true, id };
      }
      const [row] = await db.insert(schema.venues).values(values).returning({ id: schema.venues.id });
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),

  saveCollection: defineAction({
    description: "新增或更新一件周边/票根收藏（或心愿单）。",
    request: z.object({
      id: z.number().int().positive().optional(),
      name: z.string().trim().min(1, "请填写收藏名称").max(100),
      kind: str(30), artist: str(60), acquiredOn: str(20), price,
      rating: z.number().int().min(0).max(5).default(0),
      status: z.enum(["owned", "wishlist"]).default("owned"),
      note: str(500),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) {
        await db.update(schema.collections).set(values).where(eq(schema.collections.id, id));
        ctx.invalidateQueries();
        return { ok: true, id };
      }
      const [row] = await db.insert(schema.collections).values(values).returning({ id: schema.collections.id });
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),

  deleteRecord: defineAction({
    description: "删除一条记录（艺人/演出/盯票/场地/收藏）。",
    request: z.object({
      kind: z.enum(["artist", "show", "watch", "venue", "collection"]),
      id: z.number().int().positive(),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      if (args.kind === "artist") await db.delete(schema.artists).where(eq(schema.artists.id, args.id));
      else if (args.kind === "show") await db.delete(schema.shows).where(eq(schema.shows.id, args.id));
      else if (args.kind === "watch") await db.delete(schema.watches).where(eq(schema.watches.id, args.id));
      else if (args.kind === "venue") await db.delete(schema.venues).where(eq(schema.venues.id, args.id));
      else await db.delete(schema.collections).where(eq(schema.collections.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, id: args.id };
    },
  }),
} satisfies ActionsModule;
