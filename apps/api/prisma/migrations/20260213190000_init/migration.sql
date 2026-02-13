-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "PrinterVendor" AS ENUM ('HP', 'OKI', 'OTHER');

-- CreateEnum
CREATE TYPE "PrinterStatus" AS ENUM ('ONLINE', 'OFFLINE', 'DEGRADED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "SupplyType" AS ENUM ('TONER', 'DRUM', 'FUSER', 'BELT', 'WASTE');

-- CreateEnum
CREATE TYPE "SupplyColor" AS ENUM ('CYAN', 'MAGENTA', 'YELLOW', 'BLACK', 'NONE');

-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('SUPPLY_REPLACED', 'PRINTER_OFFLINE', 'SUPPLY_LOW', 'SUPPLY_EMPTY', 'POLL_FAILED');

-- CreateTable
CREATE TABLE "Printer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ipAddress" TEXT NOT NULL,
    "vendor" "PrinterVendor" NOT NULL,
    "model" TEXT,
    "serialNumber" TEXT,
    "location" TEXT,
    "snmpCommunity" TEXT NOT NULL DEFAULT 'public',
    "snmpPort" INTEGER NOT NULL DEFAULT 161,
    "snmpVersion" TEXT NOT NULL DEFAULT '2c',
    "pollIntervalMinutes" INTEGER NOT NULL DEFAULT 60,
    "status" "PrinterStatus" NOT NULL DEFAULT 'UNKNOWN',
    "lastSeenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Printer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplyItem" (
    "id" TEXT NOT NULL,
    "printerId" TEXT NOT NULL,
    "type" "SupplyType" NOT NULL,
    "color" "SupplyColor" NOT NULL DEFAULT 'NONE',
    "label" TEXT NOT NULL,
    "externalKey" TEXT,
    "capacityPages" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "installedAt" TIMESTAMP(3),
    "lastKnownLevelPct" DECIMAL(5,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupplyItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplyHistoryLog" (
    "id" TEXT NOT NULL,
    "printerId" TEXT NOT NULL,
    "supplyItemId" TEXT NOT NULL,
    "collectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "levelPct" DECIMAL(5,2) NOT NULL,
    "rawValue" INTEGER,
    "source" TEXT NOT NULL DEFAULT 'SNMP',

    CONSTRAINT "SupplyHistoryLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Event" (
    "id" TEXT NOT NULL,
    "printerId" TEXT NOT NULL,
    "supplyItemId" TEXT,
    "type" "EventType" NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "levelBeforePct" DECIMAL(5,2),
    "levelAfterPct" DECIMAL(5,2),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Printer_ipAddress_key" ON "Printer"("ipAddress");

-- CreateIndex
CREATE INDEX "Printer_status_idx" ON "Printer"("status");

-- CreateIndex
CREATE INDEX "Printer_vendor_idx" ON "Printer"("vendor");

-- CreateIndex
CREATE INDEX "SupplyItem_printerId_isActive_idx" ON "SupplyItem"("printerId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "SupplyItem_printerId_type_color_label_key" ON "SupplyItem"("printerId", "type", "color", "label");

-- CreateIndex
CREATE INDEX "SupplyHistoryLog_supplyItemId_collectedAt_idx" ON "SupplyHistoryLog"("supplyItemId", "collectedAt");

-- CreateIndex
CREATE INDEX "SupplyHistoryLog_printerId_collectedAt_idx" ON "SupplyHistoryLog"("printerId", "collectedAt");

-- CreateIndex
CREATE UNIQUE INDEX "SupplyHistoryLog_supplyItemId_collectedAt_key" ON "SupplyHistoryLog"("supplyItemId", "collectedAt");

-- CreateIndex
CREATE INDEX "Event_printerId_occurredAt_idx" ON "Event"("printerId", "occurredAt");

-- CreateIndex
CREATE INDEX "Event_supplyItemId_occurredAt_idx" ON "Event"("supplyItemId", "occurredAt");

-- CreateIndex
CREATE INDEX "Event_type_occurredAt_idx" ON "Event"("type", "occurredAt");

-- AddForeignKey
ALTER TABLE "SupplyItem" ADD CONSTRAINT "SupplyItem_printerId_fkey" FOREIGN KEY ("printerId") REFERENCES "Printer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplyHistoryLog" ADD CONSTRAINT "SupplyHistoryLog_printerId_fkey" FOREIGN KEY ("printerId") REFERENCES "Printer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplyHistoryLog" ADD CONSTRAINT "SupplyHistoryLog_supplyItemId_fkey" FOREIGN KEY ("supplyItemId") REFERENCES "SupplyItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_printerId_fkey" FOREIGN KEY ("printerId") REFERENCES "Printer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_supplyItemId_fkey" FOREIGN KEY ("supplyItemId") REFERENCES "SupplyItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

