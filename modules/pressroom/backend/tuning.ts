// The engine's numbers that the panel sets. Applied with the models, so a change works without a restart.
import { setStaleOnDiscoveryHours } from "@aihot/backend/content/materials";
import { THRESHOLDS } from "@aihot/backend/events/graph";
import { GRAY_MIN_CONF } from "@aihot/backend/events/group";
import { RETRY } from "@aihot/backend/jobs/content";
import { RELATE_MIN_CONF, setTieMinConfidence } from "@aihot/backend/events/relate";
import { SIGNAL_MIN_CONF } from "@aihot/backend/events/signals";
import { EMBED_INPUT } from "@aihot/backend/providers/embeddings";
import type { Settings } from "./settings.ts";

export function applyTuning(cfg: Settings): void {
  const thresholds = THRESHOLDS as unknown as Record<string, number>;
  for (const key of Object.keys(thresholds)) if (cfg[`th_${key}`] !== undefined) thresholds[key] = Number(cfg[`th_${key}`]);
  GRAY_MIN_CONF.occurrence = Number(cfg.grayOccurrence);
  GRAY_MIN_CONF.story = Number(cfg.grayStory);
  setTieMinConfidence(Number(cfg.tieConfidence));
  RELATE_MIN_CONF.development = Number(cfg.developmentConfidence);
  RELATE_MIN_CONF.reaction = Number(cfg.reactionConfidence);
  RELATE_MIN_CONF.sameOccurrence = Number(cfg.sameOccurrenceConfidence);
  SIGNAL_MIN_CONF.occurrence = Number(cfg.signalOccurrenceConfidence);
  SIGNAL_MIN_CONF.story = Number(cfg.signalStoryConfidence);
  EMBED_INPUT.chars = Number(cfg.embedChars);
  RETRY.minutes = String(cfg.retryMinutes).split(",").map(Number).filter((n) => n >= 0);
  RETRY.badAnswers = Number(cfg.badAnswers);
  RETRY.extract = Number(cfg.extractRetries);
  RETRY.outageMinutes = Number(cfg.outageMinutes);
  setStaleOnDiscoveryHours(Number(cfg.staleOnDiscoveryHours));
}
