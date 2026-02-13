import { Router } from "express";
import { Prisma, PrinterStatus, PrinterVendor } from "@prisma/client";
import { z } from "zod";

import { prisma } from "../db/prisma.js";
import { calculateSupplyDepletionPrediction } from "../services/prediction/predictDepletionDate.js";
import { pollSinglePrinter } from "../services/snmp/printerPoller.js";

const router = Router();
const createPrinterSchema = z.object({
  name: z.string().min(2).max(120),
  ipAddress: z.string().ip(),
  vendor: z.nativeEnum(PrinterVendor),
  model: z.string().min(1).max(120).optional(),
  location: z.string().min(1).max(120).optional(),
  snmpCommunity: z.string().min(1).max(120).default("public"),
  snmpPort: z.number().int().min(1).max(65535).default(161),
  snmpVersion: z.enum(["1", "2c"]).default("2c"),
  pollIntervalMinutes: z.number().int().min(5).max(1440).default(60)
});

router.get("/dashboard", async (_request, response, next) => {
  try {
    const printers = await prisma.printer.findMany({
      include: {
        supplyItems: {
          where: { isActive: true },
          orderBy: { updatedAt: "desc" }
        }
      }
    });

    const withPredictions = await Promise.all(
      printers.map(async (printer) => {
        const supplies = await Promise.all(
          printer.supplyItems.map(async (supplyItem) => {
            const prediction = await calculateSupplyDepletionPrediction({
              supplyItemId: supplyItem.id
            });

            return {
              id: supplyItem.id,
              label: supplyItem.label,
              type: supplyItem.type,
              color: supplyItem.color,
              levelPct: Number(supplyItem.lastKnownLevelPct ?? 0),
              estimatedDepletionDate: prediction.estimatedDepletionDate,
              daysRemaining: prediction.daysRemaining,
              averageDailyDropPct: prediction.averageDailyDropPct
            };
          })
        );

        const printerCriticality = supplies.reduce((min, supply) => {
          return Math.min(min, supply.levelPct);
        }, 100);

        return {
          id: printer.id,
          name: printer.name,
          ipAddress: printer.ipAddress,
          vendor: printer.vendor,
          model: printer.model,
          location: printer.location,
          status: printer.status,
          supplies,
          printerCriticality
        };
      })
    );

    withPredictions.sort((a, b) => a.printerCriticality - b.printerCriticality);

    response.json({
      generatedAt: new Date().toISOString(),
      printers: withPredictions
    });
  } catch (error) {
    next(error);
  }
});

router.post("/", async (request, response, next) => {
  try {
    const payload = createPrinterSchema.parse(request.body);

    const printer = await prisma.printer.create({
      data: {
        name: payload.name.trim(),
        ipAddress: payload.ipAddress.trim(),
        vendor: payload.vendor,
        model: payload.model?.trim() || null,
        location: payload.location?.trim() || null,
        snmpCommunity: payload.snmpCommunity.trim(),
        snmpPort: payload.snmpPort,
        snmpVersion: payload.snmpVersion,
        pollIntervalMinutes: payload.pollIntervalMinutes,
        status: PrinterStatus.UNKNOWN
      }
    });

    response.status(201).json({ printer });
  } catch (error) {
    if (error instanceof z.ZodError) {
      response.status(400).json({
        message: "Invalid printer payload",
        issues: error.issues
      });
      return;
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      response.status(409).json({
        message: "A printer with this IP address already exists"
      });
      return;
    }

    next(error);
  }
});

router.delete("/:printerId", async (request, response, next) => {
  try {
    const printer = await prisma.printer.delete({
      where: { id: request.params.printerId },
      select: { id: true, name: true, ipAddress: true }
    });

    response.json({
      message: "Printer deleted",
      printer
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      response.status(404).json({
        message: "Printer not found"
      });
      return;
    }

    next(error);
  }
});

router.post("/:printerId/poll", async (request, response, next) => {
  try {
    await pollSinglePrinter(request.params.printerId);
    response.status(202).json({ message: "Printer polling started" });
  } catch (error) {
    next(error);
  }
});

router.get("/:printerId/supplies/:supplyItemId/history", async (request, response, next) => {
  try {
    const history = await prisma.supplyHistoryLog.findMany({
      where: {
        printerId: request.params.printerId,
        supplyItemId: request.params.supplyItemId
      },
      orderBy: { collectedAt: "asc" },
      take: 180,
      select: {
        collectedAt: true,
        levelPct: true
      }
    });

    response.json({
      history: history.map((row) => ({
        collectedAt: row.collectedAt,
        levelPct: Number(row.levelPct)
      }))
    });
  } catch (error) {
    next(error);
  }
});

export { router as printerRoutes };
