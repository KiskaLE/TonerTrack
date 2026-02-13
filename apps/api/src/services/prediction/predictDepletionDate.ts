import { EventType, Prisma } from "@prisma/client";
import dayjs from "dayjs";

import { prisma } from "../../db/prisma.js";

const DEFAULT_LOOKBACK_DAYS = 30;

export type PredictionResult = {
  supplyItemId: string;
  currentLevelPct: number;
  averageDailyDropPct: number | null;
  daysRemaining: number | null;
  estimatedDepletionDate: Date | null;
  ratesByWindow: {
    sevenDays: number | null;
    fourteenDays: number | null;
    thirtyDays: number | null;
  };
  replacementEventsDetected: number;
};

type UsageSegment = {
  endAt: Date;
  dropPct: number;
  days: number;
};

const toNumber = (value: Prisma.Decimal | number): number => Number(value);

const averageDailyDrop = (segments: UsageSegment[], now: Date, days: number): number | null => {
  const cutoff = dayjs(now).subtract(days, "day").toDate();
  const inWindow = segments.filter((segment) => segment.endAt >= cutoff);

  if (inWindow.length === 0) {
    return null;
  }

  const totalDrop = inWindow.reduce((sum, segment) => sum + segment.dropPct, 0);
  const totalDays = inWindow.reduce((sum, segment) => sum + segment.days, 0);

  if (totalDays <= 0 || totalDrop <= 0) {
    return null;
  }

  return totalDrop / totalDays;
};

const averageOfRates = (rates: Array<number | null>): number | null => {
  const valid = rates.filter((rate): rate is number => rate !== null);

  if (valid.length === 0) {
    return null;
  }

  const total = valid.reduce((sum, rate) => sum + rate, 0);
  return total / valid.length;
};

export const calculateSupplyDepletionPrediction = async (params: {
  supplyItemId: string;
  replacementJumpThreshold?: number;
  lookbackDays?: number;
}): Promise<PredictionResult> => {
  const lookbackDays = params.lookbackDays ?? DEFAULT_LOOKBACK_DAYS;
  const replacementJumpThreshold = params.replacementJumpThreshold ?? 15;
  const now = new Date();
  const startDate = dayjs(now).subtract(Math.max(lookbackDays, 30) + 2, "day").toDate();

  const supplyItem = await prisma.supplyItem.findUnique({
    where: { id: params.supplyItemId },
    select: {
      id: true,
      printerId: true,
      historyLogs: {
        where: { collectedAt: { gte: startDate } },
        orderBy: { collectedAt: "asc" },
        select: {
          collectedAt: true,
          levelPct: true
        }
      }
    }
  });

  if (!supplyItem || supplyItem.historyLogs.length === 0) {
    return {
      supplyItemId: params.supplyItemId,
      currentLevelPct: 0,
      averageDailyDropPct: null,
      daysRemaining: null,
      estimatedDepletionDate: null,
      ratesByWindow: {
        sevenDays: null,
        fourteenDays: null,
        thirtyDays: null
      },
      replacementEventsDetected: 0
    };
  }

  const logs = supplyItem.historyLogs;
  const usageSegments: UsageSegment[] = [];
  const replacementCandidates: Array<{ occurredAt: Date; before: number; after: number }> = [];

  for (let index = 1; index < logs.length; index += 1) {
    const previous = logs[index - 1];
    const current = logs[index];

    const previousLevel = toNumber(previous.levelPct);
    const currentLevel = toNumber(current.levelPct);
    const diffDays = dayjs(current.collectedAt).diff(previous.collectedAt, "hour", true) / 24;

    if (diffDays <= 0) {
      continue;
    }

    const increase = currentLevel - previousLevel;
    if (increase >= replacementJumpThreshold) {
      replacementCandidates.push({
        occurredAt: current.collectedAt,
        before: previousLevel,
        after: currentLevel
      });
      continue;
    }

    const drop = previousLevel - currentLevel;
    if (drop <= 0) {
      continue;
    }

    usageSegments.push({
      endAt: current.collectedAt,
      dropPct: drop,
      days: diffDays
    });
  }

  let replacementEventsDetected = 0;

  if (replacementCandidates.length > 0) {
    await prisma.$transaction(async (tx) => {
      for (const candidate of replacementCandidates) {
        const existingEvent = await tx.event.findFirst({
          where: {
            printerId: supplyItem.printerId,
            supplyItemId: supplyItem.id,
            type: EventType.SUPPLY_REPLACED,
            occurredAt: candidate.occurredAt
          },
          select: { id: true }
        });

        if (existingEvent) {
          continue;
        }

        await tx.event.create({
          data: {
            printerId: supplyItem.printerId,
            supplyItemId: supplyItem.id,
            type: EventType.SUPPLY_REPLACED,
            occurredAt: candidate.occurredAt,
            levelBeforePct: new Prisma.Decimal(candidate.before.toFixed(2)),
            levelAfterPct: new Prisma.Decimal(candidate.after.toFixed(2)),
            metadata: {
              reason: "Supply level jump detected from SNMP history",
              thresholdPct: replacementJumpThreshold
            }
          }
        });

        replacementEventsDetected += 1;
      }
    });
  }

  const sevenDays = averageDailyDrop(usageSegments, now, 7);
  const fourteenDays = averageDailyDrop(usageSegments, now, 14);
  const thirtyDays = averageDailyDrop(usageSegments, now, 30);

  const averageDailyDropPct = averageOfRates([sevenDays, fourteenDays, thirtyDays]);

  const latestLog = logs[logs.length - 1];
  const currentLevelPct = toNumber(latestLog.levelPct);

  if (currentLevelPct <= 0) {
    return {
      supplyItemId: supplyItem.id,
      currentLevelPct,
      averageDailyDropPct,
      daysRemaining: 0,
      estimatedDepletionDate: latestLog.collectedAt,
      ratesByWindow: {
        sevenDays,
        fourteenDays,
        thirtyDays
      },
      replacementEventsDetected
    };
  }

  if (!averageDailyDropPct || averageDailyDropPct <= 0) {
    return {
      supplyItemId: supplyItem.id,
      currentLevelPct,
      averageDailyDropPct: null,
      daysRemaining: null,
      estimatedDepletionDate: null,
      ratesByWindow: {
        sevenDays,
        fourteenDays,
        thirtyDays
      },
      replacementEventsDetected
    };
  }

  const daysRemaining = currentLevelPct / averageDailyDropPct;
  const estimatedDepletionDate = dayjs(latestLog.collectedAt).add(daysRemaining, "day").toDate();

  return {
    supplyItemId: supplyItem.id,
    currentLevelPct,
    averageDailyDropPct,
    daysRemaining,
    estimatedDepletionDate,
    ratesByWindow: {
      sevenDays,
      fourteenDays,
      thirtyDays
    },
    replacementEventsDetected
  };
};
