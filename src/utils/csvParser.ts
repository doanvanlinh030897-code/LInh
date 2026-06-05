/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ProductionRecord } from "../types";

// Helper to extract spreadsheet ID from Google Sheet URL
export function extractSheetId(url: string): string | null {
  if (!url) return null;
  
  // Format 1: https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBipIG759PM862H6-78OgGPDI/edit#gid=0
  // Format 2: https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBipIG759PM862H6-78OgGPDI/pubhtml
  const regExp = /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/;
  const matches = url.match(regExp);
  return matches ? matches[1] : null;
}

// Convert spreadsheet URL to direct CSV export URL
export function getCsvUrl(url: string): string {
  const sheetId = extractSheetId(url);
  if (!sheetId) return url;
  
  // If spreadsheet URL specifies a gid (sheet tab), try to preserve it
  const gidMatches = url.match(/[#&]gid=([0-9]+)/);
  const gid = gidMatches ? gidMatches[1] : "0";
  
  return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
}

// Custom parser to parse RFC-4180 CSV correctly
export function parseCSV(text: string): string[][] {
  const lines: string[][] = [];
  let row: string[] = [];
  let inQuotes = false;
  let currentValue = "";

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (inQuotes) {
      if (char === '"') {
        if (nextChar === '"') {
          currentValue += '"';
          i++; // Skip next quote
        } else {
          inQuotes = false;
        }
      } else {
        currentValue += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        row.push(currentValue.trim());
        currentValue = "";
      } else if (char === '\n' || char === '\r') {
        row.push(currentValue.trim());
        currentValue = "";
        
        if (row.length > 0 && !(row.length === 1 && row[0] === "")) {
          lines.push(row);
        }
        row = [];
        
        if (char === '\r' && nextChar === '\n') {
          i++; // Skip extra line-ending char
        }
      } else {
        currentValue += char;
      }
    }
  }

  // Handle trailing row
  if (currentValue || row.length > 0) {
    row.push(currentValue.trim());
    if (row.length > 0 && !(row.length === 1 && row[0] === "")) {
      lines.push(row);
    }
  }

  return lines;
}

// Standard normalization function to match headers
function normalizeString(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Remove Vietnamese accents
    .replace(/[^a-z0-9]/g, "");    // Remove special chars and spaces
}

export interface HeaderIndexMap {
  projectCode: number;
  workshop: number;
  category: number;
  date: number;
  plan: number;
  actual: number;
}

// Find columns dynamically by matching headers
export function detectHeaders(headers: string[]): HeaderIndexMap {
  const map: HeaderIndexMap = {
    projectCode: -1,
    workshop: -1,
    category: -1,
    date: -1,
    plan: -1,
    actual: -1,
  };

  headers.forEach((header, index) => {
    const norm = normalizeString(header);
    
    // Exact or loose match for Project Code
    if (
      /maduan|project|da|mprj|code|symbol/i.test(norm) ||
      norm.includes("duan") ||
      norm.includes("maproject")
    ) {
      if (map.projectCode === -1) map.projectCode = index;
    }
    // Workshop
    else if (
      /xuong|factory|workshop|plant|facility|nha_may/i.test(norm) ||
      norm.includes("xuongsx") ||
      norm.includes("xuongsanxuat")
    ) {
      if (map.workshop === -1) map.workshop = index;
    }
    // Category / Item
    else if (
      /hangmuc|category|item|task|cong_viec|tengiaidoan/i.test(norm) ||
      norm.includes("hangmuc") ||
      norm.includes("nhiemvu")
    ) {
      if (map.category === -1) map.category = index;
    }
    // Date
    else if (
      /ngay|date|time|period/i.test(norm) ||
      norm === "ngay" ||
      norm.includes("datetime")
    ) {
      if (map.date === -1) map.date = index;
    }
    // Plan
    else if (
      /kehoach|plan|target|goal|muctieu|soluongkh|dinhmuc/i.test(norm) ||
      norm.includes("kehoach") ||
      norm.includes("targetqty")
    ) {
      if (map.plan === -1) map.plan = index;
    }
    // Actual
    else if (
      /thucte|actual|real|output|done|datduoc|soluongtt|hoanthanh/i.test(norm) ||
      norm.includes("thucte") ||
      norm.includes("datduoc")
    ) {
      if (map.actual === -1) map.actual = index;
    }
  });

  // Fallbacks by hard position if some are not detected
  if (map.projectCode === -1 && headers.length > 0) map.projectCode = 0;
  if (map.workshop === -1 && headers.length > 1) map.workshop = 1;
  if (map.category === -1 && headers.length > 2) map.category = 2;
  if (map.date === -1 && headers.length > 3) map.date = 3;
  if (map.plan === -1 && headers.length > 4) map.plan = 4;
  if (map.actual === -1 && headers.length > 5) map.actual = 5;

  return map;
}

// Convert cell to clean float number supporting both VN and EN locale formats
function cleanNumber(val: string): number {
  if (!val) return 0;
  let clean = val.trim();
  // If there's a dot but also comma, e.g. 7.605.586,12
  if (clean.includes(".") && clean.includes(",")) {
    clean = clean.replace(/\./g, "").replace(/,/g, ".");
  } else if (clean.includes(".") && clean.indexOf(".") !== clean.lastIndexOf(".")) {
    // Multiple dots are thousand separators, e.g. 7.605.586
    clean = clean.replace(/\./g, "");
  } else if (clean.includes(",") && clean.indexOf(",") !== clean.lastIndexOf(",")) {
    // Multiple commas are thousand separators, e.g. 7,605,586
    clean = clean.replace(/,/g, "");
  } else if (clean.includes(",") && !clean.includes(".")) {
    // Single comma could be decimal or thousand separator. Check position or normalize
    // In VN sheets, single comma is decimal (e.g. 43,2). Let's check length after comma.
    const parts = clean.split(",");
    if (parts[1] && parts[1].length === 3) {
      // Thousand separator, e.g. "6,227"
      clean = clean.replace(/,/g, "");
    } else {
      // Decimal, e.g. "43,2"
      clean = clean.replace(/,/g, ".");
    }
  } else if (clean.includes(".") && !clean.includes(",")) {
    // Single dot can be thousand or decimal.
    const parts = clean.split(".");
    if (parts[1] && parts[1].length === 3) {
      // In this sheet steel weight is thousands e.g., 6.227 is 6,227 kgs. 
      // If it has multiple dots or is highly likely a thousand separator:
      clean = clean.replace(/\./g, "");
    }
  }
  const parsed = parseFloat(clean);
  return isNaN(parsed) ? 0 : parsed;
}

function cleanPercent(val: string): number {
  if (!val) return 0;
  let clean = val.replace(/%/g, "").trim();
  clean = clean.replace(/,/g, ".");
  const parsed = parseFloat(clean);
  return isNaN(parsed) ? 0 : parsed;
}

// Convert raw rows to typed records with automated advanced detection
export function mapRowsToRecords(rows: string[][], headerMap: HeaderIndexMap): ProductionRecord[] {
  const records: ProductionRecord[] = [];
  
  // 1. Detect if this is the Advanced 6-stage steel fabrication sheet
  let isAdvanced = false;
  if (rows.length >= 4) {
    const row3 = rows[3] || [];
    if (
      row3[0]?.trim() === "Project" && 
      row3[1]?.trim() === "Phase" && 
      row3[2]?.trim() === "Type" && 
      row3[3]?.trim() === "XGC"
    ) {
      isAdvanced = true;
    }
  }

  if (isAdvanced) {
    // For advanced sheet structure:
    // Headers are in Row 3. Data starts from Row 4.
    // Index 0: Project, Index 1: Phase, Index 2: Type, Index 3: XGC (Workshop)
    // Index 4: TSL (Total Qty), Index 5: TKL (Total Weight)
    for (let i = 4; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.length < 6) continue;

      const projectRaw = row[0]?.trim() || "";
      const phaseRaw = row[1]?.trim() || "";
      const typeRaw = row[2]?.trim() || "";
      const workshopRaw = row[3]?.trim() || "";

      // Skip empty or aggregate total rows
      if (!projectRaw && !phaseRaw && !typeRaw && !workshopRaw) continue;
      
      const totalQty = cleanNumber(row[4]);
      const totalWeight = cleanNumber(row[5]);

      if (totalQty === 0 && totalWeight === 0) continue;

      // Extract stage metrics
      // Stages layout:
      // 1. Cắt thép: Actual Pct Col 26, Plan Pct Col 32
      // 2. Ráp thô: Done Qty Col 6, Done Wt Col 7, Left Qty Col 8, Left Wt Col 9, Actual Pct Col 27, Plan Pct Col 33
      // 3. Ráp hoàn thiện: Done Qty Col 10, Done Wt Col 11, Left Qty Col 12, Left Wt Col 13, Actual Pct Col 28, Plan Pct Col 34
      // 4. Hàn hoàn thiện: Done Qty Col 14, Done Wt Col 15, Left Qty Col 16, Left Wt Col 17, Actual Pct Col 29, Plan Pct Col 35
      // 5. Sơn hoàn thiện: Done Qty Col 18, Done Wt Col 19, Left Qty Col 20, Left Wt Col 21, Actual Pct Col 30, Plan Pct Col 36
      // 6. Giao hàng: Done Qty Col 22, Done Wt Col 23, Left Qty Col 24, Left Wt Col 25, Actual Pct Col 31, Plan Pct Col 37

      const pCut = cleanPercent(row[32]);
      const aCut = cleanPercent(row[26]);

      const pBuilt = cleanPercent(row[33]);
      const aBuilt = cleanPercent(row[27]);

      const pFit = cleanPercent(row[34]);
      const aFit = cleanPercent(row[28]);

      const pWeld = cleanPercent(row[35]);
      const aWeld = cleanPercent(row[29]);

      const pPaint = cleanPercent(row[36]);
      const aPaint = cleanPercent(row[30]);

      const pPack = cleanPercent(row[37]);
      const aPack = cleanPercent(row[31]);

      const stages: any[] = [
        {
          name: "Cắt thép",
          planPct: pCut,
          actualPct: aCut,
          planWeight: totalWeight * (pCut / 100),
          actualWeight: totalWeight * (aCut / 100),
          doneQty: aCut >= 100 ? totalQty : 0,
          doneWeight: totalWeight * (aCut / 100),
          leftQty: aCut >= 100 ? 0 : totalQty,
          leftWeight: Math.max(0, (totalWeight * (pCut - aCut)) / 100)
        },
        {
          name: "Ráp thô",
          planPct: pBuilt,
          actualPct: aBuilt,
          planWeight: totalWeight * (pBuilt / 100),
          actualWeight: totalWeight * (aBuilt / 100),
          doneQty: cleanNumber(row[6]),
          doneWeight: cleanNumber(row[7]),
          leftQty: cleanNumber(row[8]),
          leftWeight: cleanNumber(row[9])
        },
        {
          name: "Ráp hoàn thiện",
          planPct: pFit,
          actualPct: aFit,
          planWeight: totalWeight * (pFit / 100),
          actualWeight: totalWeight * (aFit / 100),
          doneQty: cleanNumber(row[10]),
          doneWeight: cleanNumber(row[11]),
          leftQty: cleanNumber(row[12]),
          leftWeight: cleanNumber(row[13])
        },
        {
          name: "Hàn hoàn thiện",
          planPct: pWeld,
          actualPct: aWeld,
          planWeight: totalWeight * (pWeld / 100),
          actualWeight: totalWeight * (aWeld / 100),
          doneQty: cleanNumber(row[14]),
          doneWeight: cleanNumber(row[15]),
          leftQty: cleanNumber(row[16]),
          leftWeight: cleanNumber(row[17])
        },
        {
          name: "Sơn hoàn thiện",
          planPct: pPaint,
          actualPct: aPaint,
          planWeight: totalWeight * (pPaint / 100),
          actualWeight: totalWeight * (aPaint / 100),
          doneQty: cleanNumber(row[18]),
          doneWeight: cleanNumber(row[19]),
          leftQty: cleanNumber(row[20]),
          leftWeight: cleanNumber(row[21])
        },
        {
          name: "Giao hàng",
          planPct: pPack,
          actualPct: aPack,
          planWeight: totalWeight * (pPack / 100),
          actualWeight: totalWeight * (aPack / 100),
          doneQty: cleanNumber(row[22]),
          doneWeight: cleanNumber(row[23]),
          leftQty: cleanNumber(row[24]),
          leftWeight: cleanNumber(row[25])
        }
      ];

      // Format date for display (e.g. from the start / end range of Giao Hang)
      let dateText = "N/A";
      if (row[38]) { // Start date of Cắt thép as a point
        dateText = row[38].trim();
      }

      records.push({
        id: `adv-row-${i}`,
        projectCode: projectRaw || "Trống",
        workshop: workshopRaw || "Trống",
        category: typeRaw || phaseRaw || "Cấu kiện",
        date: dateText,
        plan: totalWeight, // Total Weight is overall plan tonnage
        actual: totalWeight * (aPack / 100), // Delivered weight is final actual
        phase: phaseRaw,
        type: typeRaw,
        totalQty,
        totalWeight,
        isAdvanced: true,
        stages
      });
    }

    return records;
  }

  // 2. Normal standard parsing fallback (if normal simple sheets are mapped)
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;

    const projectCode = headerMap.projectCode !== -1 ? (row[headerMap.projectCode] || "N/A") : "N/A";
    const workshop = headerMap.workshop !== -1 ? (row[headerMap.workshop] || "N/A") : "N/A";
    const category = headerMap.category !== -1 ? (row[headerMap.category] || "N/A") : "N/A";
    
    // Date cleaning
    let date = "N/A";
    if (headerMap.date !== -1 && row[headerMap.date]) {
      const rawDate = row[headerMap.date].trim();
      const dmyMatch = rawDate.match(/^(\d{1,2})[\/\.-](\d{1,2})[\/\.-](\d{4})$/);
      if (dmyMatch) {
        const day = dmyMatch[1].padStart(2, "0");
        const month = dmyMatch[2].padStart(2, "0");
        const year = dmyMatch[3];
        date = `${year}-${month}-${day}`;
      } else {
        date = rawDate;
      }
    }

    const plan = headerMap.plan !== -1 ? cleanNumber(row[headerMap.plan]) : 0;
    const actual = headerMap.actual !== -1 ? cleanNumber(row[headerMap.actual]) : 0;

    if (projectCode !== "N/A" || workshop !== "N/A" || plan > 0 || actual > 0) {
      records.push({
        id: `row-${i}`,
        projectCode,
        workshop,
        category,
        date,
        plan,
        actual
      });
    }
  }

  return records.sort((a, b) => {
    if (a.date === "N/A") return 1;
    if (b.date === "N/A") return -1;
    return a.date.localeCompare(b.date);
  });
}
