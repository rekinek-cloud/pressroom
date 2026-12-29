// The Pressroom module in the engine's sockets (site/modules/server.ts).
import { defineServerModule } from "@aihot/backend/modules";
import { derived } from "./backend/secrets.ts";

// The engine wants secrets of its own; they follow from the one key the container is started with.
if (process.env.PRESSROOM_SECRET) {
  process.env.SESSION_SECRET ||= derived("engine-session");
  process.env.IMG_PROXY_SIGN_SECRET ||= derived("engine-images");
}

const { analyze } = await import("./backend/analyze.ts");
const { gate, registerRoutes } = await import("./api/routes.ts");
const { applyModels } = await import("./backend/models.ts");
const { runBackupIfDue, started, stopped, watch } = await import("./backend/ops.ts");
const { prompt } = await import("./backend/prompts.ts");
const { setGroupingPack } = await import("@aihot/backend/events/signature");
const { failureKind, ProviderRejectedError } = await import("@aihot/backend/providers/receipts");
const { reserve, settle } = await import("./backend/spend.ts");
const { inPolish } = await import("./backend/grouping.ts");
const { settings } = await import("./backend/settings.ts");

// No subject is assumed: the dictionaries of company and product names of the industry pack are not used.
setGroupingPack({ entities: [], productFamilies: [], hostSurfaces: [], benchmarks: [], researchOrgs: [], rollingUrlPrefixes: [] });

let timer: NodeJS.Timeout | undefined;

export default defineServerModule({
  name: "pressroom",
  overrides: {
    gate,
    analyze,
    reservePaid: reserve,
    settlePaid: settle,
    // The engine asks which of two reports are the same news in Chinese; ours is Polish and set in the panel.
    prompt: async (purpose, _system, user) => {
      if (purpose !== "group_gray") return null;
      const [p, cfg] = await Promise.all([prompt("laczenie"), settings()]);
      return {
        system: p.text, version: `laczenie@${p.version}`, user: typeof user === "string" ? inPolish(user) : undefined,
        temperature: Number(cfg.temp_laczenie), maxTokens: Number(cfg.len_laczenie),
      };
    },
    // Without a model a report waits to be joined, rather than be joined by plain rules for good.
    groupingWaits: true,
    // Set on arrival, so that a new report without a date does not queue behind the whole backlog.
    undatedIsNews: true,
    remembersFirstListing: true,
    disabledSchedules: [
      "content.translate", "content.english", "reports.compose", "reports.notify", "seo.indexnow", "seo.baidu-push",
      "feedback.forward", "ops.alerts", "ops.digest", "ops.weekly", "ops.backup", "sources.x-renames", "sources.icons",
    ],
    storyDigests: false,
    judgesHeadlines: true,
    // A provider that is down, refuses the key or has no funds is not the report's fault: it waits.
    waitsOut: (error) => failureKind(error) === "outage" || (error instanceof ProviderRejectedError && error.accessRefused),
  },
  editorial: { analysisPurposes: ["pr_ocena", "pr_pisanie"] },
  http: registerRoutes,
  schedules: [
    { name: "pressroom.watch", cron: "*/5 * * * *", run: () => watch() },
    { name: "pressroom.backup", cron: "4-59/10 * * * *", run: () => runBackupIfDue() },
  ],
  start: async () => {
    await applyModels();
    await started();
    // The engine picks the model of a grouping before it calls it: keep the registry current.
    timer = setInterval(() => applyModels().catch((error) => console.error("applyModels", String(error))), 5_000);
  },
  stop: async () => {
    if (!timer) return;
    clearInterval(timer);
    await stopped();
  },
});
