/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { 
  Database, Link2, HelpCircle, CheckCircle2, AlertCircle, FileSpreadsheet, Copy, Sparkles, Check, RefreshCw,
  Plus, Trash2, ExternalLink
} from "lucide-react";
import { SheetConfig, SheetLink } from "../types";
import { GOOGLE_SHEETS_TEMPLATE_LINK, DEMO_SHEET_URL } from "../data/demoData";

const DEFAULT_SHEET_LINKS: SheetLink[] = [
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

interface SheetConnectorProps {
  config: SheetConfig;
  onUpdateConfig: (newConfig: Partial<SheetConfig> & { forceFetch?: boolean }) => Promise<void>;
  isLoading: boolean;
  error: string | null;
  rowCount: number;
  isDarkMode?: boolean;
}

export default function SheetConnector({ 
  config, onUpdateConfig, isLoading, error, rowCount, isDarkMode 
}: SheetConnectorProps) {
  const [copied, setCopied] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Local state to manage multiple sheet links
  const [links, setLinks] = useState<SheetLink[]>(() => {
    return config.sheetLinks && config.sheetLinks.length > 0 
      ? config.sheetLinks 
      : DEFAULT_SHEET_LINKS;
  });

  const handleSaveAll = async (customLinksList?: SheetLink[]) => {
    setSaveSuccess(false);
    const targetLinksList = customLinksList || links;

    // Filter and sanitize entries
    const sanitized = targetLinksList.map(l => ({
      ...l,
      name: l.name.trim() || `Nguồn ${l.id}`,
      url: l.url.trim()
    }));

    await onUpdateConfig({
      isCustom: true,
      sheetLinks: sanitized,
      forceFetch: true
    });

    if (!error) {
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    }
  };

  const loadDemoTemplate = () => {
    setLinks(DEFAULT_SHEET_LINKS);
    handleSaveAll(DEFAULT_SHEET_LINKS);
  };

  const handleAddLink = () => {
    const newId = String(Date.now());
    setLinks(prev => [
      ...prev,
      {
        id: newId,
        name: `Dự án mới ${prev.length + 1}`,
        url: "",
        enabled: true
      }
    ]);
  };

  const handleRemoveLink = (id: string) => {
    setLinks(prev => prev.filter(l => l.id !== id));
  };

  const handleToggleLink = (id: string) => {
    setLinks(prev => prev.map(l => l.id === id ? { ...l, enabled: !l.enabled } : l));
  };

  const handleChangeLinkField = (id: string, field: "name" | "url", value: string) => {
    setLinks(prev => prev.map(l => l.id === id ? { ...l, [field]: value } : l));
  };

  const handleResetToDefaults = () => {
    if (window.confirm("Bạn có chắc chắn muốn khôi phục danh sách liên kết mẫu mặc định?")) {
      setLinks(DEFAULT_SHEET_LINKS);
      handleSaveAll(DEFAULT_SHEET_LINKS);
    }
  };

  const copyTemplateColumns = () => {
    const text = "Mã Dự Án\tXưởng sản xuất\tHạng mục\tNgày\tKế hoạch\tThực tế\nPRJ-01\tXưởng Cơ khí 1\tGia công cơ bản\t2026-06-01\t100\t95";
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-8" id="sheets-connector-workspace">
      
      {/* Connection Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Main configuration form */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-6 shadow-sm space-y-6 transition-colors">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 rounded-xl border border-slate-100 dark:border-slate-800">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Cấu hình kết nối Google Sheets</h2>
              <p className="text-xs text-slate-500">Chuyển đổi giữa Chế độ mẫu thử nghiệm và Liên kết thực tế</p>
            </div>
          </div>

          {/* Mode Switcher Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 p-1.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-850">
            <button
              onClick={() => {
                onUpdateConfig({ isCustom: false, forceFetch: true });
              }}
              className={`flex-1 flex items-center justify-center gap-2.5 py-3 rounded-xl transition-all text-sm font-semibold cursor-pointer ${
                !config.isCustom 
                  ? "bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-sm" 
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-450 dark:hover:text-slate-200"
              }`}
              id="switch-demo-mode"
            >
              <Sparkles className="w-4 h-4 text-amber-500" />
              Sử dụng Dữ liệu mẫu (Giao diện Offline)
            </button>
            <button
              onClick={() => {
                onUpdateConfig({ isCustom: true, forceFetch: true });
              }}
              className={`flex-1 flex items-center justify-center gap-2.5 py-3 rounded-xl transition-all text-sm font-semibold cursor-pointer ${
                config.isCustom 
                  ? "bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shadow-sm" 
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-450 dark:hover:text-slate-200"
              }`}
              id="switch-sheets-mode"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
              Liên kết Google Sheets trực tuyến
            </button>
          </div>

          {/* Custom Sheet Connection Form */}
          {config.isCustom && (
            <div className="space-y-6 animate-fadeIn">
              
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
                    <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Danh sách các liên kết nguồn Google Sheets ({links.length}):
                  </label>
                  
                  <button
                    onClick={handleResetToDefaults}
                    className="text-[11px] font-semibold text-slate-500 dark:text-slate-450 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1 transition-colors cursor-pointer"
                    title="Khôi phục liên kết mặc định"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Khôi phục mặc định
                  </button>
                </div>

                {/* Grid / List of current Links */}
                <div className="space-y-4">
                  {links.map((link, idx) => (
                    <div 
                      key={link.id} 
                      className={`relative p-4 rounded-xl border transition-all ${
                        link.enabled 
                          ? "bg-white dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 shadow-xs" 
                          : "bg-slate-50/70 dark:bg-slate-950/20 border-slate-200/50 dark:border-slate-850 opacity-75"
                      }`}
                    >
                      <div className="flex flex-col gap-3">
                        
                        {/* Title and toggle row */}
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 flex-1 w-full min-w-0">
                            <span className="flex items-center justify-center w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-950 text-[10px] font-bold text-slate-500 dark:text-slate-450 shrink-0">
                              {idx + 1}
                            </span>
                            <input
                              type="text"
                              value={link.name}
                              onChange={(e) => handleChangeLinkField(link.id, "name", e.target.value)}
                              placeholder="Nhập tên dự án (ví dụ: Dự án 1: PVF Hưng Yên)"
                              className="font-bold text-slate-800 dark:text-slate-100 text-sm bg-transparent focus:bg-slate-100 dark:focus:bg-slate-950 focus:px-2 focus:py-1 rounded border border-transparent focus:border-slate-200 dark:focus:border-slate-800 outline-none flex-1 transition-all min-w-0"
                            />
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {/* Toggle checkbox styled nicely */}
                            <button
                              onClick={() => handleToggleLink(link.id)}
                              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                link.enabled 
                                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/20" 
                                  : "bg-slate-200/60 dark:bg-slate-800 text-slate-500 dark:text-slate-450 border border-transparent"
                              }`}
                              title={link.enabled ? "Bật hoạt động" : "Tắt hoạt động"}
                            >
                              {link.enabled ? (
                                <>
                                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                                  Bật
                                </>
                              ) : (
                                "Tắt"
                              )}
                            </button>

                            {/* Delete button */}
                            <button
                              onClick={() => handleRemoveLink(link.id)}
                              className="p-1 px-2 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
                              title="Xóa liên kết này"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* URL row */}
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <div className="absolute inset-y-0 left-3 flex items-center col-span-1 pointer-events-none text-slate-400">
                              <Link2 className="w-3.5 h-3.5" />
                            </div>
                            <input
                              type="text"
                              className="w-full text-xs bg-slate-50 dark:bg-slate-950 focus:bg-white dark:focus:bg-slate-900 border border-slate-150 dark:border-slate-800 focus:border-slate-300 dark:focus:border-slate-700 rounded-lg pl-9 pr-4 py-2 outline-none text-slate-700 dark:text-slate-300 transition-all font-mono"
                              placeholder="Dán link Google Sheet (Bất kỳ ai có liên kết đều xem được)"
                              value={link.url}
                              onChange={(e) => handleChangeLinkField(link.id, "url", e.target.value)}
                            />
                          </div>

                          {link.url && (
                            <a
                              href={link.url}
                              target="_blank"
                              rel="noreferrer"
                              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:text-slate-450 dark:hover:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-lg transition-colors flex items-center justify-center shrink-0"
                              title="Mở Google Sheets"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                        </div>

                      </div>
                    </div>
                  ))}

                  {links.length === 0 && (
                    <div className="p-8 border border-dashed border-slate-200 dark:border-slate-805 rounded-2xl text-center text-slate-400 dark:text-slate-500 space-y-2">
                      <p className="text-xs">Chưa cài đặt bất kỳ liên kết Google Sheets nào.</p>
                      <p className="text-[11px] text-slate-400">Hãy nhấn nút bên dưới để tạo mới.</p>
                    </div>
                  )}

                  {/* Add action */}
                  <div className="flex justify-between items-center pt-2">
                    <button
                      onClick={handleAddLink}
                      className="px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-250 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-slate-300 transition-all rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Thêm liên kết mới
                    </button>

                    <button
                      onClick={() => handleSaveAll()}
                      disabled={isLoading}
                      className="px-5 py-2.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-305 dark:disabled:bg-slate-805 disabled:text-slate-500 text-white rounded-xl shadow-sm transition-colors flex items-center gap-2 cursor-pointer"
                    >
                      {isLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                      Lưu & Đồng bộ nguồn
                    </button>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-relaxed pt-2">
                  Lưu ý: Thiết lập quyền chia sẻ của tất cả trang tính ở trạng thái <strong className="text-slate-600 dark:text-slate-400">"Bất kỳ ai có liên kết - Anyone with link"</strong> được vai trò <strong className="text-slate-600 dark:text-slate-400">"Người xem - Viewer"</strong> để ứng dụng có quyền kết xuất bộ truyền tin trực tiếp.
                </p>
              </div>

              {/* Status Section */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                {isLoading && (
                  <div className="p-4 bg-slate-50 dark:bg-slate-950 text-slate-705 text-slate-705 dark:text-slate-300 border border-slate-100 dark:border-slate-850 rounded-xl flex items-center gap-3 animate-pulse">
                    <RefreshCw className="w-5 h-5 text-emerald-500 animate-spin animate-spin-reverse" />
                    <div className="text-xs">
                      <p className="font-semibold text-slate-800 dark:text-slate-100">Đang thực hiện phân tích và đồng bộ hóa...</p>
                      <p className="text-slate-500 dark:text-slate-400 mt-0.5">Đang liên hệ cổng máy chủ Google Sheets, phân tích cấu trúc cột, vui lòng chờ trong giây lát.</p>
                    </div>
                  </div>
                )}

                {!isLoading && error && (
                  <div className="p-4 bg-rose-50 dark:bg-rose-950/20 text-rose-700 dark:text-rose-400 border border-rose-100 dark:border-rose-900/30 rounded-xl flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" />
                    <div className="text-xs space-y-1">
                      <p className="font-bold text-rose-900 dark:text-rose-300">Lỗi đồng bộ hóa dữ liệu</p>
                      <p className="leading-relaxed">{error}</p>
                      <div className="pt-2 flex gap-4">
                        <button 
                          onClick={loadDemoTemplate}
                          className="font-semibold text-rose-800 dark:text-rose-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          📋 Thử nghiệm bằng Mẫu Google Sheets chạy thử của chúng tôi
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {!isLoading && !error && rowCount > 0 && (
                  <div className="p-4 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-805 text-emerald-800 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30 rounded-xl flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0 text-emerald-500" />
                    <div className="text-xs">
                      <p className="font-bold text-emerald-900 dark:text-emerald-300">Liên kết hoạt động tốt!</p>
                      <p className="text-emerald-700 dark:text-emerald-400 mt-0.5">
                        Kiểm duyệt thành công <strong className="text-emerald-900 dark:text-emerald-300">{rowCount} dòng dữ liệu</strong> từ trang tính. Hệ thống AI đã thực hiện phân bổ cột, chuẩn hóa mã vùng thời gian và cập nhật bộ lọc.
                      </p>
                      {config.lastSynced && (
                        <p className="text-[10px] text-emerald-600 dark:text-emerald-500 mt-2">
                          Tổng số bản ghi: {rowCount} | Thời gian khớp dữ liệu cuối: {config.lastSynced}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* If Offline Demo Mode is selected */}
          {!config.isCustom && (
            <div className="p-6 bg-slate-50/50 dark:bg-slate-950/20 rounded-xl border border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400 space-y-3">
              <div className="flex gap-3 text-xs">
                <CheckCircle2 className="w-5 h-5 text-slate-500 dark:text-slate-400 shrink-0" />
                <div>
                  <p className="font-bold text-slate-800 dark:text-slate-205">Chế độ vận hành Ngoại tuyến (Dữ liệu mẫu)</p>
                  <p className="leading-relaxed mt-1 text-slate-500 dark:text-slate-405">
                    Đang hiển thị dữ liệu mô phỏng dự án cho các xưởng lắp ráp kết cấu thép và gia công hàn xì. Bạn có thể nhấn lọc dữ liệu, đổi phân cụm biểu đồ bên thẻ <strong className="text-slate-800 dark:text-slate-200">Báo cáo biểu đồ</strong> để kiểm chứng hoạt động.
                  </p>
                  <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-550">
                    Khi đã sẵn sàng, hãy chọn thẻ <strong>"Liên kết Google Sheets trực tuyến"</strong> phía trên để đưa dữ liệu xưởng của chính bạn lên biểu đồ.
                  </p>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Right Help Sidebar */}
        <div className="bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-6 shadow-sm space-y-5 transition-colors">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <HelpCircle className="w-4 h-4 text-slate-500" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">Hướng dẫn nhanh</h3>
          </div>

          <div className="space-y-4 text-xs text-slate-600 dark:text-slate-400">
            <div className="space-y-1">
              <p className="font-semibold text-slate-800 dark:text-slate-200">Bước 1: Tạo tệp trang tính</p>
              <p className="leading-relaxed text-slate-500 dark:text-slate-450">
                Tạo một tệp Google Sheet mới, đặt tên các cột đúng chuẩn của bạn (hỗ trợ cả Tiếng Việt và Tiếng Anh).
              </p>
            </div>

            <div className="space-y-1">
              <p className="font-semibold text-slate-800 dark:text-slate-200">Bước 2: Cài đặt tiêu đề cột đúng</p>
              <div className="bg-white dark:bg-slate-950 p-2 rounded-lg border border-slate-100 dark:border-slate-850 font-mono text-[10px] text-slate-500 dark:text-slate-450 space-y-1">
                <p>💡 <span className="font-bold text-slate-700 dark:text-slate-200">Tiêu đề hỗ trợ:</span></p>
                <p>• Mã dự án | Project</p>
                <p>• Xưởng sản xuất | Workshop</p>
                <p>• Hạng mục | Category</p>
                <p>• Ngày | Date (định dạng DD/MM/YYYY)</p>
                <p>• Kế hoạch | Plan (dạng số)</p>
                <p>• Thực tế | Actual (dạng số)</p>
              </div>
              <button 
                onClick={copyTemplateColumns}
                className="text-[10px] font-bold text-slate-700 hover:text-black dark:text-slate-350 dark:hover:text-white flex items-center gap-1 mt-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                Sao chép hàng mẫu thử nhanh
              </button>
            </div>

            <div className="space-y-1">
              <p className="font-semibold text-slate-800 dark:text-slate-200">Bước 3: Chia sẻ chế độ công khai</p>
              <p className="leading-relaxed text-slate-500 dark:text-slate-450">
                Ấn nút <strong>Chia sẻ (Share)</strong> ở góc phải tệp Sheets, thiết lập từ hạn chế sang <strong>"Bất kỳ ai có liên kết cũng xem được" (Anyone with the link)</strong>.
              </p>
            </div>

            <div className="space-y-1">
              <p className="font-semibold text-slate-800 dark:text-slate-200">Bước 4: Sử dụng biểu mẫu cực nhanh</p>
              <a 
                href={GOOGLE_SHEETS_TEMPLATE_LINK} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="block text-center mt-2 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-slate-300 transition-colors font-semibold py-2.5 rounded-xl font-mono text-xs shadow-sm hover:shadow"
              >
                📥 Nhấp tạo bản sao mẫu từ Google Sheets
              </a>
            </div>
          </div>
        </div>

      </div>

      {/* Guide Visual Matrix */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-6 shadow-sm transition-colors">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-450" />
          Cấu trúc tệp tiêu chuẩn khuyến nghị (Bạn có thể sao chép cấu trúc này):
        </h3>
        
        <div className="overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
          <table className="w-full text-left font-mono text-xs border-collapse divide-y divide-slate-100 dark:divide-slate-800">
            <thead className="bg-slate-50/50 dark:bg-slate-950/40 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-3 px-4 font-bold text-slate-700 dark:text-slate-300">Mã Dự Án (Project)</th>
                <th className="py-3 px-4 font-bold text-slate-700 dark:text-slate-300">Xưởng sản xuất (Workshop)</th>
                <th className="py-3 px-4 font-bold text-slate-700 dark:text-slate-300">Hạng mục (Category)</th>
                <th className="py-3 px-4 font-bold text-slate-700 dark:text-slate-300">Ngày (Date)</th>
                <th className="py-3 px-4 font-bold text-slate-700 dark:text-slate-300 text-right">Kế hoạch (Plan)</th>
                <th className="py-3 px-4 font-bold text-slate-700 dark:text-slate-300 text-right">Thực tế (Actual)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-300">
              <tr>
                <td className="py-2.5 px-4 text-emerald-700 dark:text-emerald-400 font-bold">DA-WIND-01</td>
                <td className="py-2.5 px-4 font-sans">Xưởng Cơ khí 1</td>
                <td className="py-2.5 px-4 font-sans">Gia công dầm xoắn</td>
                <td className="py-2.5 px-4">01/06/2026</td>
                <td className="py-2.5 px-4 text-right">150</td>
                <td className="py-2.5 px-4 text-right font-bold text-slate-800 dark:text-slate-150">145</td>
              </tr>
              <tr className="bg-slate-50/20 dark:bg-slate-950/10">
                <td className="py-2.5 px-4 text-emerald-700 dark:text-emerald-400 font-bold">DA-WIND-01</td>
                <td className="py-2.5 px-4 font-sans">Xưởng Lắp ráp 2</td>
                <td className="py-2.5 px-4 font-sans">Đấu nối cáp điện</td>
                <td className="py-2.5 px-4">01/06/2026</td>
                <td className="py-2.5 px-4 text-right">80</td>
                <td className="py-2.5 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400">82</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 text-emerald-700 dark:text-emerald-400 font-bold">DA-STEEL-02</td>
                <td className="py-2.5 px-4 font-sans">Xưởng Cơ khí 1</td>
                <td className="py-2.5 px-4 font-sans">Hàn giá cột thép</td>
                <td className="py-2.5 px-4">02/06/2026</td>
                <td className="py-2.5 px-4 text-right">200</td>
                <td className="py-2.5 px-4 text-right font-bold text-slate-800 dark:text-slate-150">190</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-slate-400 mt-2 font-sans italic text-center">
          * Gợi ý: Thuật toán thông minh sẽ tự chuẩn hóa nếu bạn viết cột là "Ma du an", "ma DA", "nhamay"...
        </p>
      </div>

    </div>
  );
}
