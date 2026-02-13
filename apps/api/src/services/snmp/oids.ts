import { PrinterVendor } from "@prisma/client";

export type SupplyOidProfile = {
  profileName: string;
  descriptionOid: string;
  currentLevelOid: string;
  maxLevelOid: string;
};

const standardPrinterMib: SupplyOidProfile = {
  profileName: "STANDARD_PRINTER_MIB",
  descriptionOid: "1.3.6.1.2.1.43.11.1.1.6.1",
  currentLevelOid: "1.3.6.1.2.1.43.11.1.1.9.1",
  maxLevelOid: "1.3.6.1.2.1.43.11.1.1.8.1"
};

const hpVendorMib: SupplyOidProfile = {
  profileName: "HP_VENDOR_MIB",
  descriptionOid: "1.3.6.1.4.1.11.2.3.9.4.2.1.1.1.1",
  currentLevelOid: "1.3.6.1.4.1.11.2.3.9.4.2.1.1.5.1",
  maxLevelOid: "1.3.6.1.4.1.11.2.3.9.4.2.1.1.4.1"
};

const okiVendorMib: SupplyOidProfile = {
  profileName: "OKI_VENDOR_MIB",
  descriptionOid: "1.3.6.1.4.1.2001.1.1.1.1.1.1.3.1",
  currentLevelOid: "1.3.6.1.4.1.2001.1.1.1.1.1.1.4.1",
  maxLevelOid: "1.3.6.1.4.1.2001.1.1.1.1.1.1.5.1"
};

const vendorSpecificProfiles: Record<PrinterVendor, SupplyOidProfile[]> = {
  HP: [hpVendorMib, standardPrinterMib],
  OKI: [okiVendorMib, standardPrinterMib],
  OTHER: [standardPrinterMib]
};

export const getSupplyOidProfiles = (vendor: PrinterVendor): SupplyOidProfile[] => {
  return vendorSpecificProfiles[vendor] ?? [standardPrinterMib];
};
