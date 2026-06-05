/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo, Fragment } from "react";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell
} from "recharts";
import { 
  Filter, RotateCcw, TrendingUp, CheckCircle, BarChart3, ListCollapse, 
  Search, ShieldAlert, Layers, Percent, FileText, ChevronDown, ChevronUp, Box, CheckSquare
} from "lucide-react";
import { ProductionRecord } from "../types";
import { motion, AnimatePresence } from "motion/react";

interface DashboardProps {
  records: ProductionRecord[];
  isDemoMode: boolean;
  onRefresh: () => void;
  isLoading: boolean;
  isDarkMode?: boolean;
}

export default function Dashboard({ records, isDemoMode, onRefresh, isLoading, isDarkMode = false }: DashboardProps) {
  // 1. Filter States
  const [selectedSource, setSelectedSource] = useState<string>("ALL");
  const [filterPhase, setFilterPhase] = useState<string>("ALL");
  const [filterType, setFilterType] = useState<string>("ALL");
  const [filterWorkshop, setFilterWorkshop] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [displayUnit, setDisplayUnit] = useState<"weight" | "qty">("weight");
  
  // Row expansion state for details accordion
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  // 2. Extracted Options based on available data
  const sources = useMemo(() => {
    return Array.from(new Set(records.map(r => r.projectSource).filter(Boolean)));
  }, [records]);

  const phases = useMemo(() => {
    return Array.from(new Set(records.map(r => r.phase || r.category).filter(Boolean)));
  }, [records]);

  const types = useMemo(() => {
    return Array.from(new Set(records.map(r => r.type || r.category).filter(Boolean)));
  }, [records]);

  const workshops = useMemo(() => {
    return Array.from(new Set(records.map(r => r.workshop).filter(Boolean)));
  }, [records]);

  // Reset Filters helper
  const handleResetFilters = () => {
    setSelectedSource("ALL");
    setFilterPhase("ALL");
    setFilterType("ALL");
    setFilterWorkshop("ALL");
    setSearchTerm("");
  };

  // 3. Filtering Records
  const filteredRecords = useMemo(() => {
    return records.filter(record => {
      // 1. Source filter
      if (selectedSource !== "ALL" && record.projectSource !== selectedSource) {
        return false;
      }
      // 2. Phase filter
      if (filterPhase !== "ALL" && (record.phase || record.category) !== filterPhase) {
        return false;
      }
      // 3. Type filter
      if (filterType !== "ALL" && (record.type || record.category) !== filterType) {
        return false;
      }
      // 4. Workshop filter
      if (filterWorkshop !== "ALL" && record.workshop !== filterWorkshop) {
        return false;
      }
      // 5. Search box filter
      if (searchTerm) {
        const query = searchTerm.toLowerCase();
        const inProject = record.projectCode?.toLowerCase().includes(query);
        const inPhase = record.phase?.toLowerCase().includes(query) || record.category?.toLowerCase().includes(query);
        const inType = record.type?.toLowerCase().includes(query);
        const inWorkshop = record.workshop?.toLowerCase().includes(query);
        if (!inProject && !inPhase && !inType && !inWorkshop) {
          return false;
        }
      }
      return true;
    });
  }, [records, selectedSource, filterPhase, filterType, filterWorkshop, searchTerm]);

  // 4. KPIs Computations
  const stats = useMemo(() => {
    let totalQty = 0;
    let totalWeight = 0; // Total tonnage
    let finishedWeight = 0; // Tonnage completed (usually equivalent to stage 6 delivered)
    let finishedQty = 0;

    // Advanced stages overall summary
    let sumCutPct = 0;
    let sumBuiltPct = 0;
    let sumFitPct = 0;
    let sumWeldPct = 0;
    let sumPaintPct = 0;
    let sumPackPct = 0;
    let count = 0;

    filteredRecords.forEach(r => {
      totalQty += r.totalQty || r.plan || 0;
      totalWeight += r.totalWeight || r.plan || 0;
      
      if (r.stages && r.stages.length >= 6) {
        const packStage = r.stages[5];
        finishedWeight += packStage.actualWeight || 0;
        finishedQty += packStage.doneQty || 0;

        sumCutPct += r.stages[0].actualPct || 0;
        sumBuiltPct += r.stages[1].actualPct || 0;
        sumFitPct += r.stages[2].actualPct || 0;
        sumWeldPct += r.stages[3].actualPct || 0;
        sumPaintPct += r.stages[4].actualPct || 0;
        sumPackPct += r.stages[5].actualPct || 0;
        count++;
      } else {
        finishedWeight += r.actual || 0;
        finishedQty += r.actual || 0;
      }
    });

    const completionRate = totalWeight > 0 ? (finishedWeight / totalWeight) * 100 : 0;
    const remainingWeight = Math.max(0, totalWeight - finishedWeight);
    const remainingQty = Math.max(0, totalQty - finishedQty);

    return {
      totalQty,
      totalWeightTons: totalWeight / 1000,
      finishedWeightTons: finishedWeight / 1000,
      remainingWeightTons: remainingWeight / 1000,
      totalWeight,
      finishedWeight,
      remainingWeight,
      remainingQty,
      finishedQty,
      completionRate,
      avgStagesPct: count > 0 ? {
        "Cắt thép": sumCutPct / count,
        "Ráp thô": sumBuiltPct / count,
        "Ráp hoàn thiện": sumFitPct / count,
        "Hàn hoàn thiện": sumWeldPct / count,
        "Sơn hoàn thiện": sumPaintPct / count,
        "Giao hàng": sumPackPct / count,
      } : null
    };
  }, [filteredRecords]);

  // 5. CHART DATA: 6 Stages Plan vs Actual Weight / Qty
  const stagesChartData = useMemo(() => {
    const list = [
      { name: "Cắt thép", planValue: 0, actualValue: 0, doneQty: 0, leftQty: 0 },
      { name: "Ráp thô", planValue: 0, actualValue: 0, doneQty: 0, leftQty: 0 },
      { name: "Ráp hoàn thiện", planValue: 0, actualValue: 0, doneQty: 0, leftQty: 0 },
      { name: "Hàn hoàn thiện", planValue: 0, actualValue: 0, doneQty: 0, leftQty: 0 },
      { name: "Sơn hoàn thiện", planValue: 0, actualValue: 0, doneQty: 0, leftQty: 0 },
      { name: "Giao hàng", planValue: 0, actualValue: 0, doneQty: 0, leftQty: 0 }
    ];

    filteredRecords.forEach(r => {
      const isRecordAdvanced = r.isAdvanced && r.stages && r.stages.length >= 6;
      
      list.forEach((stage, idx) => {
        if (isRecordAdvanced && r.stages) {
          const st = r.stages[idx];
          if (st) {
            stage.planValue += st.planWeight || 0;
            stage.actualValue += st.actualWeight || 0;
            stage.doneQty += st.doneQty || 0;
            stage.leftQty += st.leftQty || 0;
          }
        } else {
          // Fallback simple allocation for demo or simple sheets
          const fraction = (idx + 1) / 6;
          stage.planValue += r.plan;
          stage.actualValue += r.actual * fraction;
          stage.doneQty += r.plan;
          stage.leftQty += Math.max(0, r.plan - r.actual * fraction);
        }
      });
    });

    return list.map(item => ({
      ...item,
      // Convert to Tấn (Tons) for weight representation
      PlanWeightTons: Math.round((item.planValue / 1000) * 100) / 100,
      ActualWeightTons: Math.round((item.actualValue / 1000) * 100) / 100,
      RemainingWeightTons: Math.round((Math.max(0, item.planValue - item.actualValue) / 1000) * 100) / 100,
      
      // Quantities
      PlanQty: Math.round(item.doneQty + item.leftQty),
      ActualQty: Math.round(item.doneQty),
      RemainingQty: Math.round(item.leftQty)
    }));
  }, [filteredRecords]);

  // Pie chart metrics: Finished vs Remaining weight
  const pieChartData = useMemo(() => {
    return [
      { name: "Gia công xong", value: Math.round(stats.finishedWeight), color: "#10b981" },
      { name: "Khối lượng còn lại", value: Math.round(stats.remainingWeight), color: "#cbd5e1" }
    ];
  }, [stats]);

  // Workshop comparison data for "Ráp Hoàn Thiện"
  const workshopRapHTChartData = useMemo(() => {
    const workshopTotals: { [key: string]: { planWeight: number; doneWeight: number; planQty: number; doneQty: number } } = {};
    
    // Initialize for all workshops
    workshops.forEach(ws => {
      workshopTotals[ws] = { planWeight: 0, doneWeight: 0, planQty: 0, doneQty: 0 };
    });

    filteredRecords.forEach(record => {
      const ws = record.workshop;
      if (!ws) return;
      if (!workshopTotals[ws]) {
        workshopTotals[ws] = { planWeight: 0, doneWeight: 0, planQty: 0, doneQty: 0 };
      }

      const isAdvanced = record.isAdvanced && record.stages && record.stages.length >= 6;
      const rapHTStage = isAdvanced ? record.stages![2] : null;
      const totalWeightVal = record.totalWeight || record.plan || 0;
      const totalQtyVal = record.totalQty || record.plan || 0;

      // Plan Weight
      const planWeight = rapHTStage
        ? (typeof rapHTStage.planWeight === "number" ? rapHTStage.planWeight : (totalWeightVal * (rapHTStage.planPct / 100)))
        : totalWeightVal;

      // Done Weight
      const doneWeight = rapHTStage
        ? (typeof rapHTStage.doneWeight === "number" ? rapHTStage.doneWeight : (totalWeightVal * (rapHTStage.actualPct / 100)))
        : totalWeightVal;

      // Plan Qty
      const planQty = rapHTStage && typeof rapHTStage.planQty === "number" 
        ? rapHTStage.planQty 
        : totalQtyVal;

      // Done Qty
      const doneQty = rapHTStage && typeof rapHTStage.doneQty === "number" 
        ? rapHTStage.doneQty 
        : (rapHTStage ? Math.round(totalQtyVal * (rapHTStage.actualPct / 100)) : totalQtyVal);

      workshopTotals[ws].planWeight += planWeight;
      workshopTotals[ws].doneWeight += doneWeight;
      workshopTotals[ws].planQty += planQty;
      workshopTotals[ws].doneQty += doneQty;
    });

    return Object.entries(workshopTotals).map(([ws, data]) => ({
      workshop: ws,
      planWeightTons: Math.round((data.planWeight / 1000) * 100) / 100,
      doneWeightTons: Math.round((data.doneWeight / 1000) * 100) / 100,
      remainingWeightTons: Math.round((Math.max(0, data.planWeight - data.doneWeight) / 1000) * 100) / 100,
      planQty: Math.round(data.planQty),
      doneQty: Math.round(data.doneQty),
      remainingQty: Math.round(Math.max(0, data.planQty - data.doneQty)),
      completionRate: data.planWeight > 0 ? (data.doneWeight / data.planWeight) * 100 : 0
    }));
  }, [filteredRecords, workshops]);

  const toggleRowExpansion = (id: string) => {
    setExpandedRowId(prev => prev === id ? null : id);
  };

  return (
    <div className="space-y-8" id="dashboard-tab">
      
      {/* 1. SOURCE SELECTOR TABS (PVF Hưng Yên vs Phú Quốc vs All) */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-slate-900 text-white p-6 rounded-2xl shadow-md border border-slate-800 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-slate-900 to-indigo-950 opacity-40 pointer-events-none" />
        <div className="relative z-10 space-y-1">
          <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-emerald-400" />
            Báo Cáo Tiến Độ Chế Tạo Kết Cấu Thép
          </h2>
          <p className="text-xs text-slate-300">
            Giám sát dữ liệu trực tiếp 6 công đoạn của 02 Dự án Trang tính
          </p>
        </div>

        {/* Source filtering segmented buttons */}
        <div className="flex flex-wrap items-center gap-2 bg-slate-850 p-1.5 rounded-xl border border-slate-800 relative z-10">
          <button
            onClick={() => setSelectedSource("ALL")}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
              selectedSource === "ALL" 
                ? "bg-emerald-500 text-white shadow" 
                : "text-slate-300 hover:text-white"
            }`}
          >
            Tất cả 2 dự án
          </button>
          
          <button
            onClick={() => setSelectedSource("Dự án 1: PVF Hưng Yên")}
            className={`px-3 py-2 text-xs font-semibold rounded-lg transition-all text-left ${
              selectedSource === "Dự án 1: PVF Hưng Yên" 
                ? "bg-emerald-500 text-white shadow" 
                : "text-slate-300 hover:text-white"
            }`}
          >
            Dự án 1: PVF Hưng Yên
          </button>

          <button
            onClick={() => setSelectedSource("Dự án 2: Phú Quốc T2")}
            className={`px-3 py-2 text-xs font-semibold rounded-lg transition-all text-left ${
              selectedSource === "Dự án 2: Phú Quốc T2" 
                ? "bg-emerald-500 text-white shadow" 
                : "text-slate-300 hover:text-white"
            }`}
          >
            Dự án 2: Phú Quốc T2
          </button>
        </div>
      </div>

      {/* 2. ADVANCED INTERACTIVE FILTERS BLOCK */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800/80 p-6 shadow-sm space-y-5 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-50 dark:border-slate-800/80 pb-4">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-slate-50 dark:bg-slate-950/40 rounded-lg text-slate-700 dark:text-slate-350">
              <Filter className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Bộ lọc thông số</h3>
              <p className="text-[10px] text-slate-400 dark:text-slate-500">Thu hẹp phạm vi tìm kiếm bản vẽ cấu kiện</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isDemoMode && (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30">
                Chế độ dự phòng offline
              </span>
            )}
            <button
              onClick={handleResetFilters}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 bg-slate-50 hover:bg-slate-100 dark:bg-slate-950/20 dark:hover:bg-slate-950/40 rounded-lg transition-colors border border-slate-100 dark:border-slate-800"
            >
              <RotateCcw className="w-3 h-3" />
              Đặt lại lọc
            </button>
            <button
              onClick={onRefresh}
              disabled={isLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 dark:bg-emerald-600 dark:hover:bg-emerald-700 rounded-lg transition-all disabled:opacity-50 cursor-pointer"
            >
              Cập nhật online
            </button>
          </div>
        </div>

        {/* Filters grid layout */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* Phase Filter */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-450 uppercase tracking-wider">Hạng mục (Phase)</label>
            <select
              value={filterPhase}
              onChange={(e) => setFilterPhase(e.target.value)}
              className="w-full text-xs bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800 rounded-xl px-3 py-2.5 outline-none focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-all text-slate-800 dark:text-slate-100"
            >
              <option value="ALL">Tất cả hạng mục</option>
              {phases.map(ph => (
                <option key={ph} value={ph} className="dark:bg-slate-900 dark:text-slate-200">{ph}</option>
              ))}
            </select>
          </div>

          {/* Type Filter */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-450 uppercase tracking-wider">Loại Cấu Kiện</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full text-xs bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800 rounded-xl px-3 py-2.5 outline-none focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-all text-slate-800 dark:text-slate-100"
            >
              <option value="ALL">Tất cả loại cấu kiện</option>
              {types.map(ty => (
                <option key={ty} value={ty} className="dark:bg-slate-900 dark:text-slate-200">{ty}</option>
              ))}
            </select>
          </div>

          {/* Workshop Filter */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-450 uppercase tracking-wider">Xưởng sản xuất (XGC)</label>
            <select
              value={filterWorkshop}
              onChange={(e) => setFilterWorkshop(e.target.value)}
              className="w-full text-xs bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800 rounded-xl px-3 py-2.5 outline-none focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-all text-slate-800 dark:text-slate-100"
            >
              <option value="ALL">Tất cả xưởng</option>
              {workshops.map(ws => (
                <option key={ws} value={ws} className="dark:bg-slate-900 dark:text-slate-200">Xưởng {ws}</option>
              ))}
            </select>
          </div>

          {/* Search bar */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-450 uppercase tracking-wider">Tìm kiếm nhanh</label>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
              <input
                type="text"
                placeholder="Nhập tên bản vẽ, mã cấu kiện..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800 rounded-xl pl-9 pr-3 py-2.5 outline-none focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-all text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500"
              />
            </div>
          </div>

        </div>
      </div>

      {/* 3. FOUR MASTER KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* KPI 1: Tổng trọng lượng kết cấu */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-6 flex items-center justify-between shadow-sm transition-colors">
          <div className="space-y-1">
            <p className="text-xs text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider">TỔNG KHỐI LƯỢNG KẾ HOẠCH</p>
            <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 font-mono tracking-tight">
              {stats.totalWeightTons.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Tấn</span>
            </h3>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Box className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
              <span>Số lượng: {stats.totalQty.toLocaleString("vi-VN")} cái</span>
            </div>
          </div>
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950/40 rounded-2xl text-slate-600 dark:text-slate-400">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        {/* KPI 2: Khối lượng chế tạo hoàn thành */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800/80 p-6 flex items-center justify-between shadow-sm transition-colors">
          <div className="space-y-1">
            <p className="text-xs text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider">GIA CÔNG ĐÃ XONG (GIAO HÀNG)</p>
            <h3 className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono tracking-tight">
              {stats.finishedWeightTons.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} <span className="text-xs font-semibold text-emerald-500 dark:text-emerald-400">Tấn</span>
            </h3>
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
              <CheckCircle className="w-3.5 h-3.5" />
              <span>Giao xong: {stats.finishedQty.toLocaleString("vi-VN")} cái</span>
            </div>
          </div>
          <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/20 rounded-2xl text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30">
            <CheckCircle className="w-5 h-5" />
          </div>
        </div>

        {/* KPI 3: Tỷ Lệ Hoàn Thành */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800/80 p-6 flex items-center justify-between shadow-sm transition-colors">
          <div className="space-y-1.5 w-full">
            <p className="text-xs text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider">TỶ LỆ GIAO HÀNG ĐẠT ĐƯỢC</p>
            <div className="flex items-baseline gap-1">
              <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 font-mono">
                {stats.completionRate.toFixed(1)}%
              </h3>
            </div>
            {/* Visual Progress bar inside card */}
            <div className="w-full bg-slate-150 dark:bg-slate-950 rounded-full h-1.5 overflow-hidden">
              <div 
                className="h-1.5 rounded-full bg-emerald-500 transition-all duration-500" 
                style={{ width: `${Math.min(stats.completionRate, 100)}%` }}
              />
            </div>
          </div>
          <div className="p-3.5 bg-blue-50 dark:bg-blue-950/20 text-blue-600 dark:text-blue-400 rounded-2xl border border-blue-105 dark:border-blue-900/30 shrink-0 ml-4">
            <Percent className="w-5 h-5" />
          </div>
        </div>

        {/* KPI 4: Trọng lượng còn lại */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800/80 p-6 flex items-center justify-between shadow-sm transition-colors">
          <div className="space-y-1">
            <p className="text-xs text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider">KHỐI LƯỢNG CÒN LẠI PHẢI LÀM</p>
            <h3 className="text-2xl font-black text-rose-600 dark:text-rose-450 font-mono tracking-tight">
              {stats.remainingWeightTons.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} <span className="text-xs font-semibold text-rose-500 dark:text-rose-400">Tấn</span>
            </h3>
            <div className="flex items-center gap-1.5 text-[11px] text-rose-600 dark:text-rose-400 font-medium">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Chưa xong: {stats.remainingQty.toLocaleString("vi-VN")} cái</span>
            </div>
          </div>
          <div className="p-3.5 bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 rounded-2xl border border-rose-100 dark:border-rose-900/30">
            <TrendingUp className="w-5 h-5 rotate-180" />
          </div>
        </div>

      </div>

      {/* 4. VISUAL METRICS TOGGLE HEADER */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-6 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-150 dark:border-slate-800/80 pb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">Biểu đồ tiến độ chi tiết 6 công đoạn gia công</h3>
            <p className="text-xs text-slate-500">Biểu diễn các chỉ số mục tiêu, thực tế và phần lượng còn lại trên các giai đoạn</p>
          </div>

          {/* Unit Toggle controls */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 self-start">
            <button
              onClick={() => setDisplayUnit("weight")}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                displayUnit === "weight" 
                  ? "bg-white dark:bg-slate-850 text-slate-800 dark:text-slate-100 shadow" 
                  : "text-slate-500 dark:text-slate-450 hover:text-slate-850 dark:hover:text-slate-200"
              }`}
            >
              Khối lượng (Tấn)
            </button>
            <button
              onClick={() => setDisplayUnit("qty")}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                displayUnit === "qty" 
                  ? "bg-white dark:bg-slate-850 text-slate-800 dark:text-slate-100 shadow" 
                  : "text-slate-500 dark:text-slate-450 hover:text-slate-850 dark:hover:text-slate-200"
              }`}
            >
              Số lượng (Cái)
            </button>
          </div>
        </div>

        {/* TWO CHARTS GRIDS REQUESTED BY USER */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* CHART A: Grouped Plan vs Actual by Fabrication Stage */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Biểu đồ so sánh Plan và Actual</h4>
                <p className="text-[11px] text-slate-400 dark:text-slate-500">Xem tương quan khối lượng/số lượng kế hoạch vs kết quả thực tế</p>
              </div>
              <span className="text-xs bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded-md font-mono border border-transparent dark:border-slate-850">
                {displayUnit === "weight" ? "Đơn vị: Tấn" : "Đơn vị: Cái"}
              </span>
            </div>

            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stagesChartData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? "#1e293b" : "#f1f5f9"} />
                  <XAxis dataKey="name" stroke={isDarkMode ? "#64748b" : "#94a3b8"} fontSize={10} tickLine={false} />
                  <YAxis stroke={isDarkMode ? "#64748b" : "#94a3b8"} fontSize={10} tickLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: isDarkMode ? "#0f172a" : "#1e293b", borderRadius: "12px", border: isDarkMode ? "1px solid #334155" : "none" }}
                    labelStyle={{ color: isDarkMode ? "#64748b" : "#94a3b8", fontWeight: "bold", fontSize: "12px" }}
                    itemStyle={{ fontSize: "12px", color: isDarkMode ? "#f8fafc" : "#f8fafc" }}
                    formatter={(value: any, name: any) => [
                      <span className="font-mono font-bold text-white">
                        {Number(value).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}
                      </span>,
                      name === "plan" ? "📋 Kế hoạch (Plan)" : "⚡ Thực tế (Actual)"
                    ]}
                  />
                  <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: "11px", color: isDarkMode ? "#f8fafc" : "inherit" }} />
                  {/* Select corresponding data key based on toggle unit */}
                  <Bar 
                    dataKey={displayUnit === "weight" ? "PlanWeightTons" : "PlanQty"} 
                    fill="#94a3b8" 
                    name="plan" 
                    radius={[4, 4, 0, 0]} 
                    maxBarSize={30} 
                  />
                  <Bar 
                    dataKey={displayUnit === "weight" ? "ActualWeightTons" : "ActualQty"} 
                    fill="#10b981" 
                    name="actual" 
                    radius={[4, 4, 0, 0]} 
                    maxBarSize={30} 
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* CHART B: Finished vs Remaining Progress by Stage */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Biểu đồ khối lượng/số lượng gia công xong và còn lại</h4>
                <p className="text-[11px] text-slate-400 dark:text-slate-500">Tỷ lệ cấu kiện đã hoàn tất bàn giao so với cấu kiện còn tồn đọng</p>
              </div>
              <span className="text-xs bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded-md font-mono border border-transparent dark:border-slate-850">
                {displayUnit === "weight" ? "Đơn vị: Tấn" : "Đơn vị: Cái"}
              </span>
            </div>

            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stagesChartData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? "#1e293b" : "#f1f5f9"} />
                  <XAxis dataKey="name" stroke={isDarkMode ? "#64748b" : "#94a3b8"} fontSize={10} tickLine={false} />
                  <YAxis stroke={isDarkMode ? "#64748b" : "#94a3b8"} fontSize={10} tickLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: isDarkMode ? "#0f172a" : "#1e293b", borderRadius: "12px", border: isDarkMode ? "1px solid #334155" : "none" }}
                    labelStyle={{ color: isDarkMode ? "#64748b" : "#94a3b8", fontWeight: "bold", fontSize: "12px" }}
                    itemStyle={{ fontSize: "12px", color: isDarkMode ? "#f8fafc" : "#f8fafc" }}
                    formatter={(value: any, name: any) => [
                      <span className="font-mono font-bold text-white">
                        {Number(value).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}
                      </span>,
                      name === "done" ? "🟢 Đã gia công xong" : "🔴 Phần còn lại"
                    ]}
                  />
                  <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: "11px", color: isDarkMode ? "#f8fafc" : "inherit" }} />
                  <Bar 
                    dataKey={displayUnit === "weight" ? "ActualWeightTons" : "ActualQty"} 
                    stackId="a" 
                    fill="#10b981" 
                    name="done" 
                    maxBarSize={30} 
                  />
                  <Bar 
                    dataKey={displayUnit === "weight" ? "RemainingWeightTons" : "RemainingQty"} 
                    stackId="a" 
                    fill={isDarkMode ? "#334155" : "#e2e8f0"} 
                    name="remaining" 
                    radius={[4, 4, 0, 0]} 
                    maxBarSize={30} 
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

        </div>

        {/* STAGES PROGRESS PERCENTAGES METRIC CARD PANEL */}
        {stats.avgStagesPct && (
          <div className="mt-8 border-t border-slate-100 dark:border-slate-800 pt-6">
            <h4 className="text-xs font-bold text-slate-500 dark:text-slate-450 uppercase tracking-widest mb-4">TÌNH HÌNH PHẦN TRĂM HOÀN THÀNH BÌNH QUÂN CÁC CÔNG ĐOẠN (%)</h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {Object.entries(stats.avgStagesPct).map(([stageName, value]) => {
                const numVal = value as number;
                return (
                  <div key={stageName} className="bg-slate-50 dark:bg-slate-950/20 rounded-xl p-3 border border-slate-100 dark:border-slate-850 flex flex-col justify-between">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 truncate">{stageName}</span>
                    <div className="flex items-baseline gap-1 mt-2">
                      <span className="text-base font-black text-slate-800 dark:text-slate-100 font-mono">{numVal.toFixed(1)}%</span>
                    </div>
                    {/* Micro mini progress bar */}
                    <div className="w-full bg-slate-200 dark:bg-slate-900 h-1 mt-2 overflow-hidden rounded-full">
                      <div 
                        className="bg-emerald-500 h-full rounded-full" 
                        style={{ width: `${numVal}%` }} 
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* WORKSHOP COMPARISON: Ráp Hoàn Thiện Stage */}
        <div className="mt-8 pt-8 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                So sánh Sản lượng Khâu Ráp Hoàn Thiện giữa các Xưởng sản xuất (XGC)
              </h4>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">Tương quan khối lượng/số lượng kế hoạch vs kết quả thực tế đã làm khâu Ráp Hoàn Thiện theo từng xưởng</p>
            </div>
            <span className="text-[10px] bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400 px-2.5 py-1 rounded-md font-mono border border-slate-150 dark:border-slate-850 self-start font-bold">
              {displayUnit === "weight" ? "ĐƠN VỊ: TẤN" : "ĐƠN VỊ: CÁI"}
            </span>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Chart inside 2/3 cols */}
            <div className="xl:col-span-2 h-[320px] w-full bg-slate-50/50 dark:bg-slate-950/20 p-4 rounded-xl border border-slate-100 dark:border-slate-850">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={workshopRapHTChartData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? "#1e293b" : "#f1f5f9"} />
                  <XAxis dataKey="workshop" stroke={isDarkMode ? "#64748b" : "#94a3b8"} fontSize={11} tickFormatter={(v) => `Xưởng ${v}`} tickLine={false} />
                  <YAxis stroke={isDarkMode ? "#64748b" : "#94a3b8"} fontSize={10} tickLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: isDarkMode ? "#0f172a" : "#1e293b", borderRadius: "12px", border: isDarkMode ? "1px solid #334155" : "none" }}
                    labelFormatter={(label) => <span className="font-bold text-white text-xs">Xưởng: {label}</span>}
                    itemStyle={{ fontSize: "11px", color: "#f8fafc" }}
                    formatter={(value: any, name: any) => [
                      <span className="font-mono font-bold text-white">
                        {Number(value).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} {displayUnit === "weight" ? "Tấn" : "Cái"}
                      </span>,
                      name === "plan" ? "📋 Kế hoạch ráp" : name === "actual" ? "⚡ Thực tế ráp xong" : "🔴 Còn lại cần ráp"
                    ]}
                  />
                  <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: "11px", color: isDarkMode ? "#f8fafc" : "inherit" }} />
                  <Bar 
                    dataKey={displayUnit === "weight" ? "planWeightTons" : "planQty"} 
                    fill="#3b82f6" 
                    name="plan" 
                    radius={[4, 4, 0, 0]} 
                    maxBarSize={45} 
                  />
                  <Bar 
                    dataKey={displayUnit === "weight" ? "doneWeightTons" : "doneQty"} 
                    fill="#10b981" 
                    name="actual" 
                    radius={[4, 4, 0, 0]} 
                    maxBarSize={45} 
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* List/Table of stats per workshop inside 1/3 col */}
            <div className="bg-slate-50/50 dark:bg-slate-950/20 p-4 rounded-xl border border-slate-100 dark:border-slate-850 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-400 uppercase tracking-wider block">Tiến độ chi tiết từng xưởng (Ráp HT)</span>
                <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                  {workshopRapHTChartData.map((data) => (
                    <div key={data.workshop} className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-150 dark:border-slate-800 shadow-xs flex flex-col gap-1.5">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-slate-800 dark:text-slate-100 text-xs">Xưởng {data.workshop}</span>
                        <span className="text-[10px] font-black font-mono px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-800/60">
                          {data.completionRate.toFixed(1)}%
                        </span>
                      </div>
                      
                      {/* Visual rate bar */}
                      <div className="w-full bg-slate-100 dark:bg-slate-950 h-1.5 rounded-full overflow-hidden">
                        <div 
                          className="bg-emerald-500 h-full rounded-full transition-all" 
                          style={{ width: `${Math.min(data.completionRate, 100)}%` }} 
                        />
                      </div>

                      <div className="flex justify-between items-center text-[10px] text-slate-500 dark:text-slate-450 font-mono pt-0.5">
                        <span>Đã ráp: <strong className="text-slate-700 dark:text-slate-300">{displayUnit === "weight" ? data.doneWeightTons.toLocaleString("vi-VN") + " Tấn" : data.doneQty.toLocaleString("vi-VN") + " Cái"}</strong></span>
                        <span>KH: <strong className="text-slate-700 dark:text-slate-300">{displayUnit === "weight" ? data.planWeightTons.toLocaleString("vi-VN") + " Tấn" : data.planQty.toLocaleString("vi-VN") + " Cái"}</strong></span>
                      </div>
                    </div>
                  ))}
                  {workshopRapHTChartData.length === 0 && (
                    <div className="text-center py-6 text-slate-400 dark:text-slate-500 text-xs">Không tìm thấy dữ liệu xưởng</div>
                  )}
                </div>
              </div>

              <div className="bg-indigo-50/60 dark:bg-indigo-950/20 p-2.5 text-[10px] text-indigo-800 dark:text-indigo-300 rounded-lg border border-indigo-150 dark:border-indigo-900/40 flex gap-2">
                <span className="text-xs shrink-0">💡</span>
                <span>Dữ liệu ráp hoàn thiện (công đoạn 3) phân tách trực quan cho các xưởng chế tạo giúp điều phối nhân lực đúng trọng điểm.</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. INDIVIDUAL DRAWING BANDS DATA TABLE */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden transition-colors" id="table-panel">
        <div className="p-6 border-b border-slate-50 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-800 dark:text-slate-105 dark:text-slate-100 animate-fadeIn">Cơ sở dữ liệu chi tiết cấu kiện bản vẽ</h3>
            <p className="text-xs text-slate-500">
              Đang hiển thị {filteredRecords.length} dòng dữ liệu chế tạo kỹ thuật. Nhấn vào dòng để xem chi tiết 6 công đoạn.
            </p>
          </div>
          
          <div className="flex items-center gap-2 text-xs font-semibold px-3 py-1.5 text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/20 rounded-full border border-slate-100 dark:border-slate-800 self-start">
            <ListCollapse className="w-3.5 h-3.5 text-slate-500" />
            Bảng theo dõi tiến độ chi tiết
          </div>
        </div>

        {filteredRecords.length > 0 ? (
          <div className="overflow-x-auto text-slate-800 dark:text-slate-100">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-55 bg-slate-50/50 dark:bg-slate-950/50 border-b border-slate-100 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-450 uppercase tracking-wider">
                  <th className="py-4 px-4 font-semibold w-10"></th>
                  <th className="py-4 px-4 font-semibold text-slate-505 text-slate-500 dark:text-slate-400">Dự án</th>
                  <th className="py-4 px-4 font-semibold text-center text-slate-505 text-slate-500 dark:text-slate-400">Xưởng gia công</th>
                  <th className="py-4 px-4 font-semibold text-slate-505 text-slate-505 text-slate-500 dark:text-slate-400">Hạng mục</th>
                  <th className="py-4 px-4 font-semibold text-slate-505 text-slate-505 text-slate-500 dark:text-slate-400">Loại cấu kiện</th>
                  <th className="py-4 px-4 font-semibold text-right text-slate-505 text-slate-500 dark:text-slate-400">Tổng khối lượng (kg)</th>
                  <th className="py-4 px-4 font-semibold text-right text-emerald-700 dark:text-emerald-400">Đã ráp hoàn thiện (kg)</th>
                  <th className="py-4 px-4 font-semibold text-right text-rose-700 dark:text-rose-400">Còn lại (kg)</th>
                  <th className="py-4 px-4 font-semibold text-center text-slate-500 dark:text-slate-400">% Ráp HT (Kế hoạch)</th>
                  <th className="py-4 px-4 font-semibold text-center text-slate-500 dark:text-slate-400">% Ráp HT (Thực tế)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm text-slate-700 dark:text-slate-300">
                {filteredRecords.map((record) => {
                  const isAdvanced = record.isAdvanced && record.stages && record.stages.length >= 6;
                  
                  // Extract Ráp Hoàn Thiện (index 2 in stages chart/list)
                  const rapHTStage = isAdvanced ? record.stages![2] : null;
                  const totalWeightVal = record.totalWeight || record.plan || 0;

                  // Done weight for Ráp Hoàn Thiện
                  const rapHTDoneWeight = rapHTStage 
                    ? (typeof rapHTStage.doneWeight === "number" ? rapHTStage.doneWeight : (totalWeightVal * (rapHTStage.actualPct / 100)))
                    : 0;

                  // Remaining weight for Ráp Hoàn Thiện
                  const rapHTLeftWeight = rapHTStage 
                    ? (typeof rapHTStage.leftWeight === "number" ? rapHTStage.leftWeight : Math.max(0, totalWeightVal - rapHTDoneWeight))
                    : 0;

                  // Plan % & Actual %
                  const rapHTPlanPct = rapHTStage ? rapHTStage.planPct : 0;
                  const rapHTActualPct = rapHTStage ? rapHTStage.actualPct : 0;

                  const isExpanded = expandedRowId === record.id;

                  return (
                    <Fragment key={record.id}>
                      <tr 
                        onClick={() => toggleRowExpansion(record.id)}
                        className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer ${
                          isExpanded ? "bg-slate-50 dark:bg-slate-800/30" : ""
                        }`}
                      >
                        <td className="py-4 px-4 text-slate-400 dark:text-slate-500 text-center">
                          {isExpanded ? <ChevronUp className="w-4 h-4 inline-block animate-fadeIn" /> : <ChevronDown className="w-4 h-4 inline-block" />}
                        </td>
                        <td className="py-4 px-4">
                          <div className="space-y-1">
                            <span className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              record.projectSource?.includes("PVF") 
                                ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/30" 
                                : "bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-400 border border-teal-100 dark:border-teal-900/30"
                            }`}>
                              {record.projectSource || "Nhập khẩu"}
                            </span>
                            <div className="font-semibold text-slate-800 dark:text-slate-100 text-xs truncate max-w-[180px]" title={record.projectCode}>
                              {record.projectCode}
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-4 text-center">
                          <span className="font-mono text-xs font-bold text-slate-605 text-slate-600 dark:text-slate-400 bg-slate-105 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-850 px-2.5 py-0.5 rounded">
                            {record.workshop}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <div className="text-slate-700 dark:text-slate-300 text-xs max-w-[145px] truncate" title={record.phase || record.category}>
                            {record.phase || record.category}
                          </div>
                        </td>
                        <td className="py-4 px-4 text-slate-600 dark:text-slate-400 text-xs font-semibold truncate max-w-[125px]" title={record.type || record.category}>
                          {record.type || record.category || "Cấu kiện"}
                        </td>
                        <td className="py-4 px-4 text-right font-semibold font-mono text-slate-800 dark:text-slate-100 text-xs">
                          {totalWeightVal.toLocaleString("vi-VN")}
                        </td>
                        <td className="py-4 px-4 text-right font-semibold font-mono text-emerald-600 dark:text-emerald-400 text-xs">
                          {Math.round(rapHTDoneWeight).toLocaleString("vi-VN")}
                        </td>
                        <td className="py-4 px-4 text-right font-semibold font-mono text-rose-600 dark:text-rose-400 text-xs">
                          {Math.round(rapHTLeftWeight).toLocaleString("vi-VN")}
                        </td>
                        <td className="py-4 px-4 text-center">
                          <span className="text-xs font-bold font-mono text-slate-606 text-slate-600 dark:text-slate-400">
                            {rapHTPlanPct.toFixed(1)}%
                          </span>
                        </td>
                        <td className="py-4 px-4 text-center">
                          <span className={`inline-block text-[10px] font-black px-2 py-0.5 rounded ${
                            rapHTActualPct >= 100 
                              ? "bg-emerald-500 text-white" 
                              : rapHTActualPct > 0 
                                ? "bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-400 border border-amber-200/50 dark:border-amber-900/20" 
                                : "bg-slate-100 dark:bg-slate-950 text-slate-500 dark:text-slate-500"
                          }`}>
                            {rapHTActualPct.toFixed(1)}%
                          </span>
                        </td>
                      </tr>

                      {/* Row Accordion collapse drawer depicting the 6 stages progress details */}
                      {isExpanded && (
                        <tr className="bg-slate-50/50 dark:bg-slate-950/20">
                          <td colSpan={10} className="p-6 border-b border-indigo-50/30 dark:border-indigo-950/10">
                            <motion.div 
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              exit={{ opacity: 0, height: 0 }}
                              className="space-y-4"
                            >
                              <div className="flex items-center justify-between border-b border-slate-200/60 dark:border-slate-800 pb-2">
                                <h5 className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-widest flex items-center gap-1.5">
                                  <Percent className="w-4 h-4 text-emerald-500" />
                                  TIẾN ĐỘ 6 CÔNG ĐOẠN GIA CÔNG KHỐI LƯỢNG (KG)
                                </h5>
                                <span className="text-[10px] text-slate-400 dark:text-slate-500">
                                  Mã cấu kiện: {record.type || "Cấu kiện"} / Trọng lượng: {(record.totalWeight || record.plan || 0).toLocaleString("vi-VN")} kg
                                </span>
                              </div>

                              <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                                {isAdvanced && record.stages ? (
                                  record.stages.map((st, sidx) => {
                                    return (
                                      <div key={st.name} className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-2">
                                        <div className="flex items-center justify-between">
                                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block truncate">{st.name}</span>
                                          <span className="text-[9px] font-mono font-semibold bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-400 px-1.5 rounded">
                                            {st.actualPct}%
                                          </span>
                                        </div>

                                        {/* Simple stage metrics indicators */}
                                        <div className="space-y-1 text-[10px] text-slate-500 dark:text-slate-450 font-mono">
                                          <div className="flex justify-between">
                                            <span>Kế hoạch:</span>
                                            <span className="font-bold text-slate-700 dark:text-slate-350">{(st.planWeight || 0).toFixed(0)} kg</span>
                                          </div>
                                          <div className="flex justify-between">
                                            <span>Thực tế:</span>
                                            <span className="font-bold text-emerald-600 dark:text-emerald-400">{(st.actualWeight || 0).toFixed(0)} kg</span>
                                          </div>
                                          <div className="flex justify-between">
                                            <span>Còn lại:</span>
                                            <span className="font-bold text-rose-500 dark:text-rose-400">{Math.max(0, (st.planWeight || 0) - (st.actualWeight || 0)).toFixed(0)} kg</span>
                                          </div>
                                        </div>

                                        <div className="w-full bg-slate-100 dark:bg-slate-950 h-1.5 rounded-full overflow-hidden mt-1">
                                          <div 
                                            className="h-full bg-emerald-500" 
                                            style={{ width: `${Math.min(st.actualPct, 100)}%` }}
                                          />
                                        </div>
                                      </div>
                                    );
                                  })
                                ) : (
                                  <div className="col-span-6 p-4 bg-slate-50 dark:bg-slate-950/20 text-slate-500 dark:text-slate-400 rounded-xl text-center text-xs border border-transparent dark:border-slate-850">
                                    Không thể hiển thị 6 công đoạn của cấu kiện này (bản ghi không thuộc định dạng cấu trúc thép nâng cao).
                                  </div>
                                )}
                              </div>
                            </motion.div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center text-slate-400 dark:text-slate-500 flex flex-col items-center justify-center space-y-3">
            <Filter className="w-8 h-8 opacity-40 animate-pulse" />
            <p className="text-sm font-medium">Không tìm thấy bản ghi nào khớp với điều kiện lọc</p>
            <button 
              onClick={handleResetFilters}
              className="text-xs font-semibold underline text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white hover:no-underline cursor-pointer"
            >
              Xem lại tất cả dữ liệu
            </button>
          </div>
        )}
      </div>

    </div>
  );
}
