// Sniper dataset: one folder per event under data/ethglobal/<eventId>/.
// Format is documented in data/ethglobal/README.md. Everything here is plain Node (no deps).
import fs from "node:fs";
import path from "node:path";

/** Generator model (GPT-5.5) knowledge cutoff. Events starting after it can be "test". */
export const GENERATOR_KNOWLEDGE_CUTOFF = "2025-12-01";

export const SPLITS = ["dev", "test"];
export const FORMATS = ["irl", "online"];
export const SOURCE_PHASES = ["pre-event", "post-event"];
export const AWARD_KINDS = ["partner_prize", "finalist", "main_prize"];

export function readEventDataset(dir) {
  const read = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
  const submissionsText = fs.readFileSync(path.join(dir, "submissions.jsonl"), "utf8");
  const submissions = submissionsText
    .split("\n")
    .map((line, index) => ({ line: line.trim(), index }))
    .filter(({ line }) => line.length > 0)
    .map(({ line, index }) => {
      try {
        return JSON.parse(line);
      } catch (error) {
        throw new Error(`submissions.jsonl line ${index + 1}: ${error.message}`);
      }
    });
  return {
    event: read("event.json"),
    tracks: read("tracks.json"),
    submissions,
    awards: read("awards.json"),
  };
}

/** Returns { errors, warnings }. Errors block loading; warnings are reported. */
export function validateEventDataset(dataset) {
  const errors = [];
  const warnings = [];
  const { event, tracks, submissions, awards } = dataset;

  // ---- event
  for (const field of ["id", "name", "platform", "format", "startDate", "endDate", "url", "split", "capturedAt"]) {
    if (!isNonEmptyString(event?.[field])) errors.push(`event.${field} is required`);
  }
  if (event?.format && !FORMATS.includes(event.format)) errors.push(`event.format must be one of ${FORMATS.join(", ")}`);
  if (event?.split && !SPLITS.includes(event.split)) errors.push(`event.split must be one of ${SPLITS.join(", ")}`);
  if (event?.startDate && !isDate(event.startDate)) errors.push("event.startDate must be YYYY-MM-DD");
  if (event?.endDate && !isDate(event.endDate)) errors.push("event.endDate must be YYYY-MM-DD");
  if (isDate(event?.startDate) && isDate(event?.endDate) && event.endDate < event.startDate) errors.push("event.endDate is before startDate");
  if (event?.capturedAt && !isTimestamp(event.capturedAt)) errors.push("event.capturedAt must be an ISO timestamp");
  if (isDate(event?.startDate)) {
    const afterCutoff = event.startDate > GENERATOR_KNOWLEDGE_CUTOFF;
    if (event.split === "test" && !afterCutoff) {
      errors.push(`event.split is "test" but the event starts before the generator cutoff (${GENERATOR_KNOWLEDGE_CUTOFF})`);
    }
    if (event.split === "dev" && afterCutoff) {
      warnings.push(`event starts after the generator cutoff (${GENERATOR_KNOWLEDGE_CUTOFF}) but is marked "dev"`);
    }
  }
  if (event?.partnerPrizeLimit != null && !isPositiveInteger(event.partnerPrizeLimit)) errors.push("event.partnerPrizeLimit must be a positive integer or null");
  if (event?.submissionCount != null && !isPositiveInteger(event.submissionCount)) errors.push("event.submissionCount must be a positive integer or null");
  const eventId = event?.id;

  // ---- tracks
  if (!Array.isArray(tracks)) errors.push("tracks.json must be an array");
  const trackIds = new Set();
  for (const [index, track] of (Array.isArray(tracks) ? tracks : []).entries()) {
    const where = `tracks[${index}]${track?.id ? ` (${track.id})` : ""}`;
    for (const field of ["id", "sponsor", "title"]) {
      if (!isNonEmptyString(track?.[field])) errors.push(`${where}.${field} is required`);
    }
    if (track?.id) {
      if (trackIds.has(track.id)) errors.push(`${where}: duplicate track id`);
      trackIds.add(track.id);
      if (eventId && !track.id.startsWith(`${eventId}:`)) errors.push(`${where}: id must start with "${eventId}:"`);
    }
    checkSource(track?.source, where, errors);
    if (track?.source?.phase === "post-event") {
      warnings.push(`${where}: only post-event text captured; generation evals must not use it as pre-event track text`);
    }
    if (track?.totalUsd != null && !isNonNegativeNumber(track.totalUsd)) errors.push(`${where}.totalUsd must be a number >= 0 or null`);
    if (track?.places != null && !Array.isArray(track.places)) errors.push(`${where}.places must be an array`);
    for (const [placeIndex, place] of (Array.isArray(track?.places) ? track.places : []).entries()) {
      if (!isNonEmptyString(place?.label)) errors.push(`${where}.places[${placeIndex}].label is required`);
      if (place?.amountUsd != null && !isNonNegativeNumber(place.amountUsd)) errors.push(`${where}.places[${placeIndex}].amountUsd must be a number >= 0 or null`);
      if (place?.count != null && !isPositiveInteger(place.count)) errors.push(`${where}.places[${placeIndex}].count must be a positive integer`);
    }
    if (isNonNegativeNumber(track?.totalUsd) && Array.isArray(track?.places) && track.places.length) {
      const known = track.places.every((place) => isNonNegativeNumber(place?.amountUsd));
      if (known) {
        const sum = track.places.reduce((total, place) => total + place.amountUsd * (place.count ?? 1), 0);
        if (Math.abs(sum - track.totalUsd) > 1) warnings.push(`${where}: places add up to $${sum}, totalUsd is $${track.totalUsd}`);
      }
    }
    if (!isNonEmptyString(track?.requirementText)) warnings.push(`${where}: requirementText is empty`);
  }

  // ---- submissions
  if (!Array.isArray(submissions)) errors.push("submissions.jsonl must contain one JSON object per line");
  const submissionIds = new Set();
  for (const [index, submission] of (Array.isArray(submissions) ? submissions : []).entries()) {
    const where = `submissions[${index}]${submission?.id ? ` (${submission.id})` : ""}`;
    for (const field of ["id", "eventId", "name", "url"]) {
      if (!isNonEmptyString(submission?.[field])) errors.push(`${where}.${field} is required`);
    }
    if (submission?.id) {
      if (submissionIds.has(submission.id)) errors.push(`${where}: duplicate submission id`);
      submissionIds.add(submission.id);
      if (eventId && !submission.id.startsWith(`${eventId}:`)) errors.push(`${where}: id must start with "${eventId}:"`);
    }
    if (eventId && submission?.eventId && submission.eventId !== eventId) errors.push(`${where}.eventId does not match event.id`);
    if (!Array.isArray(submission?.sponsorsUsed) || submission.sponsorsUsed.some((sponsor) => !isNonEmptyString(sponsor))) {
      errors.push(`${where}.sponsorsUsed must be an array of names (empty array if none)`);
    }
    if (!isNonEmptyString(submission?.description)) warnings.push(`${where}: description is empty`);
    checkSource(submission?.source, where, errors);
  }
  if (isPositiveInteger(event?.submissionCount) && Array.isArray(submissions)) {
    const coverage = submissions.length / event.submissionCount;
    if (coverage < 0.95) {
      warnings.push(`only ${submissions.length} of ${event.submissionCount} reported submissions captured (${Math.round(coverage * 100)}%)`);
    }
  }

  // ---- awards
  if (!Array.isArray(awards)) errors.push("awards.json must be an array");
  let finalists = 0;
  const finalistIds = new Set();
  for (const [index, award] of (Array.isArray(awards) ? awards : []).entries()) {
    const where = `awards[${index}]`;
    if (!AWARD_KINDS.includes(award?.kind)) errors.push(`${where}.kind must be one of ${AWARD_KINDS.join(", ")}`);
    if (!isNonEmptyString(award?.submissionId)) errors.push(`${where}.submissionId is required`);
    else if (!submissionIds.has(award.submissionId)) errors.push(`${where}: unknown submissionId ${award.submissionId}`);
    if (award?.trackId != null && !trackIds.has(award.trackId)) errors.push(`${where}: unknown trackId ${award.trackId}`);
    if (award?.kind === "partner_prize" && award?.trackId == null) {
      if (!isNonEmptyString(award?.sponsor)) errors.push(`${where}: partner_prize needs a trackId or at least a sponsor`);
      else warnings.push(`${where}: partner_prize for ${award.sponsor} is not matched to a track`);
    }
    if (award?.amountUsd != null && !isNonNegativeNumber(award.amountUsd)) errors.push(`${where}.amountUsd must be a number >= 0 or null`);
    if (award?.kind === "finalist") {
      finalists += 1;
      if (finalistIds.has(award.submissionId)) errors.push(`${where}: duplicate finalist award for ${award.submissionId}`);
      finalistIds.add(award.submissionId);
    }
    checkSource(award?.source, where, errors);
  }
  if (finalists > 15) warnings.push(`${finalists} finalists recorded; ETHGlobal events usually have about 10`);
  if (Array.isArray(awards) && awards.length === 0) warnings.push("no awards recorded");

  return { errors, warnings };
}

function checkSource(source, where, errors) {
  if (!source || typeof source !== "object") {
    errors.push(`${where}.source is required ({ url, capturedAt, phase })`);
    return;
  }
  if (!isNonEmptyString(source.url)) errors.push(`${where}.source.url is required`);
  if (!isTimestamp(source.capturedAt)) errors.push(`${where}.source.capturedAt must be an ISO timestamp`);
  if (!SOURCE_PHASES.includes(source.phase)) errors.push(`${where}.source.phase must be one of ${SOURCE_PHASES.join(", ")}`);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

function isTimestamp(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value));
}

function isPositiveInteger(value) {
  return Number.isInteger(value) && value > 0;
}

function isNonNegativeNumber(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}
