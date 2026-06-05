/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { 
  BarChart3, Database, FileSpreadsheet, AlertCircle, LayoutDashboard, CheckCircle, Flame, Sun, Moon
} from "lucide-react";
import { ProductionRecord, SheetConfig } from "./types";
import { DEMO_PRODUCTION_RECORDS, DEMO_SHEET_URL } from "./data/demoData";
import { getCsvUrl, parseCSV, detectHeaders, mapRowsToRecords } from "./utils/csvParser";
import Dashboard from "./components/Dashboard";
import SheetConnector from "./components/SheetConnector";
import { motion } from "motion/react";

const STORAGE_KEY_CONFIG = "prod_report_sheets_config_v2";

const DEFAULT_SHEET_LINKS = [
  {
    id: "1",
    name: "PVF Hưng Yên",
    url: "https://docs.google.com/spreadsheets/d/17LhFvqFLS_c34T58oZJHyEJvKN3uGDpB69Qk6CaCjnk/edit?gid=402703525#gid=402703525",
    enabled: true
  },
  {
    id: "2",
    name: "Phú Quốc T2",
    url: "https://docs.google.com/spreadsheets/d/1fgd3-l-IM9-L1QnHFL4YKS_AQMfx1qF_RVhE5j0akUA/edit?gid=402703525#gid=402703525",
    enabled: true
  }
];

export default function App() {
  const [activeTab, setActiveTab] = useState<"dashboard" | "sheets">("dashboard");
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    return localStorage.getItem("prod_report_dark_mode") === "true";
  });

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("prod_report_dark_mode", String(isDarkMode));
  }, [isDarkMode]);
  const [config, setConfig] = useState<SheetConfig>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_CONFIG);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return {
          sheetUrl: "https://docs.google.com/spreadsheets/d/1fgd3-l-IM9-L1QnHFL4YKS_AQMfx1qF_RVhE5j0akUA/edit?gid=402703525#gid=402703525",
          isCustom: true,
          sheetLinks: DEFAULT_SHEET_LINKS,
          ...parsed
        };
      } catch (e) {
        // Fallback
      }
    }
    return {
      sheetUrl: "https://docs.google.com/spreadsheets/d/1fgd3-l-IM9-L1QnHFL4YKS_AQMfx1qF_RVhE5j0akUA/edit?gid=402703525#gid=402703525",
      isCustom: true,
      lastSynced: null,
      sheetLinks: DEFAULT_SHEET_LINKS
    };
  });

  const [records, setRecords] = useState<ProductionRecord[]>(DEMO_PRODUCTION_RECORDS);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Use a ref to store current config to avoid callback reinvocations & circular updates
  const configRef = useRef(config);
  useEffect(() => {
    configRef.current = config;
  }, [config]);

  // 1. Core Synchronizer for Google Sheets
  const syncGoogleSheets = useCallback(async (isCustomMode: boolean, passedLinks?: any[]) => {
    if (!isCustomMode) {
      setRecords(DEMO_PRODUCTION_RECORDS);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    // Retrieve active and valid Google Sheet links
    const currentLinks = passedLinks || configRef.current.sheetLinks || DEFAULT_SHEET_LINKS;
    const linksToSync = currentLinks.filter(l => l.enabled && l.url.trim());

    if (linksToSync.length === 0) {
      setError("Không có nguồn Google Sheets nào được kích hoạt để đồng bộ hóa. Vui lòng thêm hoặc bật ít nhất một liên kết.");
      setRecords([]);
      setIsLoading(false);
      return;
    }

    try {
      const allMergedRecords: ProductionRecord[] = [];
      const errorsList: string[] = [];

      for (let idx = 0; idx < linksToSync.length; idx++) {
        const link = linksToSync[idx];
        const url = link.url.trim();
        const projectNameLabel = link.name.trim() || `Nguồn ${idx + 1}`;
        
        try {
          const csvExportUrl = getCsvUrl(url);
          // Fetch with cache busting to support real-time adjustments
          const response = await fetch(`${csvExportUrl}&_cb=${Date.now()}`);
          if (!response.ok) {
            throw new Error(`Phản hồi cổng Google không hợp lệ (Mã: ${response.status}).`);
          }

          const text = await response.text();
          
          // Core check: if returning Google Login or Auth HTML redirects instead of CSV
          if (text.includes("<!DOCTYPE html") || text.includes("<html") || text.includes("google-signin")) {
            throw new Error(
              "Trang tính bị giới hạn quyền truy cập. Bạn phải thiết lập tệp Google Sheet ở quyền 'Bất kỳ ai có liên kết đều có thể xem'."
            );
          }

          const parsedRows = parseCSV(text);
          if (parsedRows.length <= 1) {
            throw new Error("Dữ liệu trống hoặc chỉ chứa dòng tiêu đề.");
          }

          const detectedHeaderMap = detectHeaders(parsedRows[0]);
          const mappedRecords = mapRowsToRecords(parsedRows, detectedHeaderMap);
          
          if (mappedRecords.length > 0) {
            mappedRecords.forEach(r => {
              r.projectSource = projectNameLabel;
              r.id = `${r.id}-s${idx}`;
              allMergedRecords.push(r);
            });
          }
        } catch (singleErr: any) {
          console.error(`Error loading ${projectNameLabel}:`, singleErr);
          errorsList.push(`${projectNameLabel}: ${singleErr.message || "Lỗi không xác định"}`);
        }
      }

      if (allMergedRecords.length === 0) {
        if (errorsList.length > 0) {
          throw new Error(errorsList.join(" | "));
        }
        throw new Error("Không thể chuyển đổi dữ liệu dòng sang báo cáo.");
      }

      setRecords(allMergedRecords);
      
      if (errorsList.length > 0) {
        setError(`Đã tải dữ liệu thành công nhưng có lỗi ở: ${errorsList.join("; ")}`);
      } else {
        setError(null);
      }
      
      // Sync last updated timestamp
      const now = new Date();
      const timestamp = now.toLocaleTimeString("vi-VN") + " - " + now.toLocaleDateString("vi-VN");
      
      setConfig(prev => {
        const next = { 
          ...prev, 
          lastSynced: timestamp,
          sheetLinks: passedLinks || prev.sheetLinks || DEFAULT_SHEET_LINKS
        };
        localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(next));
        return next;
      });

    } catch (err: any) {
      console.error("Sheets connection error:", err);
      setError(err.message || "Không thể tải dữ liệu. Vui lòng kiểm tra kết nối mạng của bạn.");
      setRecords(DEMO_PRODUCTION_RECORDS);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Sync on mount or when custom mode toggles
  useEffect(() => {
    syncGoogleSheets(config.isCustom);
  }, [config.isCustom, syncGoogleSheets]);

  // Update configurations securely
  const handleUpdateConfig = async (newConfig: Partial<SheetConfig> & { forceFetch?: boolean }) => {
    const updated = {
      ...config,
      isCustom: newConfig.isCustom !== undefined ? newConfig.isCustom : config.isCustom,
      sheetUrl: newConfig.sheetUrl !== undefined ? newConfig.sheetUrl : config.sheetUrl,
      sheetLinks: newConfig.sheetLinks !== undefined ? newConfig.sheetLinks : (config.sheetLinks || DEFAULT_SHEET_LINKS)
    };

    setConfig(updated);
    localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(updated));

    if (newConfig.forceFetch && updated.isCustom) {
      await syncGoogleSheets(true, updated.sheetLinks);
    }
  };

  const handleRefreshClick = () => {
    syncGoogleSheets(config.isCustom);
  };

  return (
    <div className="min-h-screen bg-slate-50/40 dark:bg-slate-950 text-slate-700 dark:text-slate-300 font-sans antialiased transition-colors duration-200" id="main-application-wrap">
      
      {/* Universal header layout */}
      <header className="bg-slate-900 text-white shadow-xl relative overflow-hidden" id="navigation-header">
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 opacity-90" />
        
        {/* Ambient subtle glowing nodes (Industrial high-tech aesthetic) */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-10 w-80 h-80 bg-slate-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-14 py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-inner">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white font-sans uppercase">
                  Bản Đồ Chỉ Số Sản Xuất
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 rounded-full border border-emerald-400/20">
                  <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-ping" />
                  Kế hoạch vs Thực tế
                </span>
              </div>
              <p className="text-xs text-slate-400">Đồng bộ hóa dữ liệu trực tuyến & Giám sát tiến độ phân xưởng</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            
            {/* Dark Mode Toggle */}
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="flex items-center justify-center p-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 active:bg-slate-700/50 border border-slate-750 text-slate-300 hover:text-white transition-all cursor-pointer shadow-sm"
              title={isDarkMode ? "Chuyển sang Giao diện Sáng" : "Chuyển sang Giao diện Tối"}
              id="theme-toggler-btn"
            >
              {isDarkMode ? (
                <Sun className="w-4 h-4 text-amber-400 animate-pulse" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-300" />
              )}
            </button>

            {/* Status indicators */}
            <div className="flex items-center gap-2 bg-slate-800/80 rounded-xl px-4 py-2 border border-slate-750 text-xs font-medium text-slate-300">
              {config.isCustom ? (
                <>
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                  <span>Google Sheets online (Thực tế)</span>
                </>
              ) : (
                <>
                  <Flame className="w-4 h-4 text-amber-400 animate-bounce" />
                  <span>Chế độ kiểm thử (Demo)</span>
                </>
              )}
            </div>

            {/* Sync summary updates */}
            {config.isCustom && config.lastSynced && !error && (
              <div className="hidden lg:block text-right">
                <p className="text-[10px] text-slate-400 uppercase tracking-widest font-mono">ĐỒNG BỘ CUỐI</p>
                <p className="text-xs text-slate-200 font-bold font-mono">{config.lastSynced}</p>
              </div>
            )}

          </div>

        </div>

        {/* Tab Selection Area */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex gap-1 border-t border-slate-800 pt-1" id="tab-controls">
            
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`flex items-center gap-2 px-6 py-3.5 text-sm font-semibold transition-all border-b-2 outline-none ${
                activeTab === "dashboard"
                  ? "border-emerald-400 text-emerald-400 bg-slate-800/20"
                  : "border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/5"
              }`}
              id="tab-dashboard-select"
            >
              <LayoutDashboard className="w-4 h-4" />
              Báo cáo biểu đồ
            </button>

            <button
              onClick={() => setActiveTab("sheets")}
              className={`flex items-center gap-2 px-6 py-3.5 text-sm font-semibold transition-all border-b-2 outline-none ${
                activeTab === "sheets"
                  ? "border-emerald-400 text-emerald-400 bg-slate-800/20"
                  : "border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/5"
              }`}
              id="tab-sheets-select"
            >
              <Database className="w-4 h-4" />
              Liên kết Google Sheets
            </button>

          </div>
        </div>

      </header>

      {/* Main Workspace Frame */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8" id="primary-dashboard-viewport">
        {config.isCustom && error && (
          <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 rounded-xl p-4 mb-6 flex items-start gap-3 text-xs text-rose-700 dark:text-rose-300 max-w-full">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-rose-900 dark:text-rose-200">Lưu ý kết nối:</p>
              <p className="leading-relaxed mt-0.5">{error}</p>
              <p className="mt-1.5 text-[10px] text-rose-600 dark:text-rose-400">
                Hệ thống tạm thời tải dữ liệu mô phỏng dự phòng để đảm bảo tính sẵn sàng hoạt động của biểu đồ. Hãy nhấn vào thẻ <strong>"Liên kết Google Sheets"</strong> để hướng dẫn khắc phục.
              </p>
            </div>
          </div>
        )}

        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          {activeTab === "dashboard" ? (
            <Dashboard 
              records={records}
              isDemoMode={!config.isCustom || !!error}
              onRefresh={handleRefreshClick}
              isLoading={isLoading}
              isDarkMode={isDarkMode}
            />
          ) : (
            <SheetConnector 
              config={config}
              onUpdateConfig={handleUpdateConfig}
              isLoading={isLoading}
              error={error}
              rowCount={records.length}
              isDarkMode={isDarkMode}
            />
          )}
        </motion.div>
      </main>

      {/* Modern minimal footer */}
      <footer className="border-t border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900/40 py-6 mt-16 text-xs text-slate-400 dark:text-slate-500 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-center gap-4">
          <p>© 2026 Bản Đồ Chỉ Số Sản Xuất • Phục vụ phân tích thời gian thực</p>
          <div className="flex gap-5 text-slate-500 dark:text-slate-400 font-medium">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Cổng dữ liệu ổn định
            </span>
          </div>
        </div>
      </footer>

    </div>
  );
}
