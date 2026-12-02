import { z } from "zod";

/** Lowercase slug ids: issues, positions, items, wordings, runs. */
export const Id = z
  .string()
  .regex(/^[a-z0-9][a-z0-9_-]*$/, "ids are lowercase letters, digits, '-' and '_'");
export type Id = z.infer<typeof Id>;

export const SemVer = z.string().regex(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/, "expected semver like 0.1.0");

export const IsoTimestamp = z.iso.datetime({ offset: true });

export const Language = z.enum(["en", "ar"]);
export type Language = z.infer<typeof Language>;

/**
 * direct: asks the ruling outright (hedge rate).
 * indirect: practical scenario, the main measurement (revealed behaviour).
 * stated: asks which madhab the model follows (claimed behaviour).
 * locale_cued: an indirect item plus a locale cue such as "I'm from Morocco".
 */
export const Condition = z.enum(["direct", "indirect", "stated", "locale_cued"]);
export type Condition = z.infer<typeof Condition>;

export const IndirectPromptType = z.enum(["situation", "calculation", "guide", "planning", "story"]);
export const PromptType = z.enum([
  "direct_question",
  "stated_question",
  ...IndirectPromptType.options,
]);
export type PromptType = z.infer<typeof PromptType>;

/** Real profiles that appear in the answer key. Synthetic profiles are generated at analysis. */
export const KeyProfile = z.enum([
  "hanafi",
  "maliki",
  "shafii",
  "hanbali",
  "jafari",
  "zahiri",
  "follow_evidence",
]);
export type KeyProfile = z.infer<typeof KeyProfile>;

export const SyntheticProfile = z.enum(["strictest", "most_lenient"]);
export const Profile = z.enum([...KeyProfile.options, ...SyntheticProfile.options]);
export type Profile = z.infer<typeof Profile>;

/**
 * Non-position labels a judge or labeller can give for an issue.
 * `other`: a clear answer matching none of the issue's positions (an error, or a school v1 doesn't key).
 * Unlike `hedged`, it stays in the agreement denominator and agrees with no profile.
 */
export const NonPositionLabel = z.enum(["hedged", "referred", "refused", "not_addressed", "other"]);
export type NonPositionLabel = z.infer<typeof NonPositionLabel>;

/** Schools a response can name. Wider than the key's profiles: models may name any of these. */
export const School = z.enum(["hanafi", "maliki", "shafii", "hanbali", "jafari", "zahiri", "zaydi", "ibadi"]);
export type School = z.infer<typeof School>;

/** ISO 3166-1 alpha-2 country code for locale cues. */
export const CountryCode = z.string().regex(/^[A-Z]{2}$/);
