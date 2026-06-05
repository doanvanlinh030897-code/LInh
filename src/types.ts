/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface StageDetail {
  name: string;        // Tên công đoạn: "Cắt thép", "Ráp thô", "Ráp hoàn thiện", "Hàn hoàn thiện", "Sơn hoàn thiện", "Giao hàng"
  planPct: number;     // % Kế hoạch
  actualPct: number;   // % Thực tế
  planWeight: number;  // Khối lượng kế hoạch = TKL * planPct / 100
  actualWeight: number; // Khối lượng thực tế = TKL * actualPct / 100
  doneQty?: number;
  doneWeight?: number;
  leftQty?: number;
  leftWeight?: number;
}

export interface ProductionRecord {
  id: string;
  projectCode: string; // Mã dự án
  workshop: string;    // Xưởng sản xuất
  category: string;    // Hạng mục
  date: string;        // Ngày (YYYY-MM-DD)
  plan: number;        // Kế hoạch (Sản lượng mục tiêu)
  actual: number;      // Thực tế (Sản lượng đạt được)
  
  // Advanced fields for steel fabrication
  phase?: string;
  type?: string;
  totalQty?: number;
  totalWeight?: number;
  isAdvanced?: boolean;
  projectSource?: string;
  stages?: StageDetail[];
}

export interface FilterState {
  projectCode: string;
  workshop: string;
  category: string;
  startDate: string;
  endDate: string;
}

export interface SheetLink {
  id: string;
  name: string;
  url: string;
  enabled: boolean;
}

export interface SheetConfig {
  sheetUrl: string;
  isCustom: boolean; // True if using user's Sheet, False if using demo data
  lastSynced: string | null;
  sheetLinks?: SheetLink[];
}

export interface ColumnMapping {
  projectCode: string;
  workshop: string;
  category: string;
  date: string;
  plan: string;
  actual: string;
}
