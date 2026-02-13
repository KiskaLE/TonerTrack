import {
  EventType,
  Prisma,
  Printer,
  PrinterStatus,
  PrinterVendor,
  SupplyColor,
  SupplyType
} from "@prisma/client";
import snmp from "net-snmp";

import { env } from "../../config/env.js";
import { prisma } from "../../db/prisma.js";
import { calculateSupplyDepletionPrediction } from "../prediction/predictDepletionDate.js";
import { getSupplyOidProfiles, type SupplyOidProfile } from "./oids.js";

type SnmpSupplyRow = {
  description: string;
  currentLevel: number;
  maxLevel: number;
};

const walkOid = async (session: snmp.Session, oid: string): Promise<snmp.Varbind[]> => {
  return new Promise((resolve, reject) => {
    const varbinds: snmp.Varbind[] = [];

    session.subtree(
      oid,
      20,
      (chunk) => {
        for (const varbind of chunk) {
          if (snmp.isVarbindError(varbind)) {
            reject(new Error(snmp.varbindError(varbind)));
            return;
          }

          varbinds.push(varbind);
        }
      },
      (error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(varbinds);
      }
    );
  });
};

const buildRowMap = (
  descriptionRows: snmp.Varbind[],
  currentRows: snmp.Varbind[],
  maxRows: snmp.Varbind[],
  profile: SupplyOidProfile
): SnmpSupplyRow[] => {
  const rows = new Map<string, Partial<SnmpSupplyRow>>();

  const mapByIndex = (varbinds: snmp.Varbind[], rootOid: string, key: keyof SnmpSupplyRow): void => {
    for (const varbind of varbinds) {
      const index = varbind.oid.replace(`${rootOid}.`, "");
      const value =
        typeof varbind.value === "string"
          ? varbind.value
          : typeof varbind.value === "number"
            ? varbind.value
            : Number(varbind.value);

      const row = rows.get(index) ?? {};
      row[key] = value as never;
      rows.set(index, row);
    }
  };

  mapByIndex(descriptionRows, profile.descriptionOid, "description");
  mapByIndex(currentRows, profile.currentLevelOid, "currentLevel");
  mapByIndex(maxRows, profile.maxLevelOid, "maxLevel");

  return Array.from(rows.values())
    .filter((row): row is SnmpSupplyRow => {
      return (
        typeof row.description === "string" &&
        typeof row.currentLevel === "number" &&
        typeof row.maxLevel === "number"
      );
    })
    .filter((row) => row.maxLevel > 0 && row.currentLevel >= 0);
};

const parseSupplyType = (description: string): { type: SupplyType; color: SupplyColor } => {
  const normalized = description.toLowerCase();

  const color: SupplyColor = normalized.includes("cyan")
    ? SupplyColor.CYAN
    : normalized.includes("magenta")
      ? SupplyColor.MAGENTA
      : normalized.includes("yellow")
        ? SupplyColor.YELLOW
        : normalized.includes("black")
          ? SupplyColor.BLACK
          : SupplyColor.NONE;

  const type: SupplyType = normalized.includes("drum")
    ? SupplyType.DRUM
    : normalized.includes("fuser")
      ? SupplyType.FUSER
      : normalized.includes("belt")
        ? SupplyType.BELT
        : normalized.includes("waste")
          ? SupplyType.WASTE
          : SupplyType.TONER;

  return { type, color };
};

const fetchConsumables = async (printer: Printer): Promise<SnmpSupplyRow[]> => {
  const profiles = getSupplyOidProfiles(printer.vendor);

  for (const profile of profiles) {
    const session = snmp.createSession(printer.ipAddress, printer.snmpCommunity, {
      port: printer.snmpPort,
      retries: 1,
      timeout: 5000,
      version: printer.snmpVersion === "1" ? snmp.Version1 : snmp.Version2c
    });

    try {
      const [descriptionRows, currentRows, maxRows] = await Promise.all([
        walkOid(session, profile.descriptionOid),
        walkOid(session, profile.currentLevelOid),
        walkOid(session, profile.maxLevelOid)
      ]);

      const rows = buildRowMap(descriptionRows, currentRows, maxRows, profile);
      session.close();

      if (rows.length > 0) {
        return rows;
      }
    } catch {
      session.close();
    }
  }

  throw new Error(`Could not collect SNMP supplies from ${printer.vendor} profile for ${printer.ipAddress}`);
};

const levelToPercent = (currentLevel: number, maxLevel: number): number => {
  return Math.max(0, Math.min(100, Number(((currentLevel / maxLevel) * 100).toFixed(2))));
};

export const pollSinglePrinter = async (printerId: string): Promise<void> => {
  const printer = await prisma.printer.findUnique({ where: { id: printerId } });
  if (!printer) {
    return;
  }

  try {
    const consumables = await fetchConsumables(printer);
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      for (const consumable of consumables) {
        const { type, color } = parseSupplyType(consumable.description);
        const levelPct = levelToPercent(consumable.currentLevel, consumable.maxLevel);

        const existing = await tx.supplyItem.findFirst({
          where: {
            printerId: printer.id,
            type,
            color,
            label: consumable.description
          }
        });

        const item =
          existing ??
          (await tx.supplyItem.create({
            data: {
              printerId: printer.id,
              type,
              color,
              label: consumable.description,
              capacityPages: consumable.maxLevel,
              installedAt: now
            }
          }));

        await tx.supplyHistoryLog.create({
          data: {
            printerId: printer.id,
            supplyItemId: item.id,
            collectedAt: now,
            levelPct: new Prisma.Decimal(levelPct.toFixed(2)),
            rawValue: consumable.currentLevel
          }
        });

        await tx.supplyItem.update({
          where: { id: item.id },
          data: {
            lastKnownLevelPct: new Prisma.Decimal(levelPct.toFixed(2))
          }
        });
      }

      await tx.printer.update({
        where: { id: printer.id },
        data: {
          status: PrinterStatus.ONLINE,
          lastSeenAt: now
        }
      });
    });

    const activeItems = await prisma.supplyItem.findMany({
      where: { printerId: printer.id, isActive: true },
      select: { id: true }
    });

    await Promise.all(
      activeItems.map((item) =>
        calculateSupplyDepletionPrediction({
          supplyItemId: item.id,
          replacementJumpThreshold: env.REPLACEMENT_JUMP_THRESHOLD
        })
      )
    );
  } catch (error) {
    await prisma.$transaction([
      prisma.printer.update({
        where: { id: printer.id },
        data: {
          status: PrinterStatus.OFFLINE
        }
      }),
      prisma.event.create({
        data: {
          printerId: printer.id,
          type: EventType.POLL_FAILED,
          metadata: {
            error: error instanceof Error ? error.message : "Unknown SNMP polling error"
          }
        }
      })
    ]);
  }
};

export const pollAllPrinters = async (): Promise<void> => {
  const printers = await prisma.printer.findMany({
    where: {
      vendor: {
        in: [PrinterVendor.HP, PrinterVendor.OKI]
      }
    },
    select: { id: true }
  });

  await Promise.all(printers.map((printer) => pollSinglePrinter(printer.id)));
};

export const startPollingScheduler = (intervalMinutes = env.POLL_INTERVAL_MINUTES): NodeJS.Timeout => {
  const safeIntervalMs = Math.max(intervalMinutes, 5) * 60_000;

  pollAllPrinters().catch(() => undefined);

  return setInterval(() => {
    pollAllPrinters().catch(() => undefined);
  }, safeIntervalMs);
};
