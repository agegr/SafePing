"use client";

import { useEffect, useState, useMemo } from "react";

interface RecordData {
  record_id: string;
  fields: {
    编号?: string;
    提交人?: Array<{ name: string }>;
    提交时间?: number;
    楼栋号?: string;
    楼层?: string;
    房号?: string;
    安全状态?: string;
    受伤情况?: string;
    特殊情况?: string[];
    补充说明?: Array<{ text: string }>;
  };
}

interface TableData {
  buildings: string[];
  floors: string[];
  rooms: string[];
  records: RecordData[];
}

type SafetyStatus = "safe" | "danger" | "critical" | "empty";

function getStatusFromRecord(record: RecordData | undefined): SafetyStatus {
  if (!record) return "empty";
  const status = record.fields.安全状态;
  if (!status) return "empty";
  if (status.startsWith("生命危险")) return "critical";
  if (status.startsWith("危险")) return "danger";
  if (status.startsWith("安全")) return "safe";
  return "empty";
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// 状态图标组件
function StatusIcon({ status, size = 16 }: { status: SafetyStatus; size?: number }) {
  switch (status) {
    case "safe":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      );
    case "danger":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      );
    case "critical":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      );
    default:
      return null;
  }
}

const REFRESH_INTERVAL = 30;

export default function Home() {
  const [data, setData] = useState<TableData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedBuilding, setSelectedBuilding] = useState<string>("");
  const [selectedCell, setSelectedCell] = useState<{
    building: string;
    floor: string;
    room: string;
  } | null>(null);
  const [countdown, setCountdown] = useState(REFRESH_INTERVAL);
  const [isPending, setIsPending] = useState(false);

  // 统计数据
  const stats = useMemo(() => {
    if (!data) return { safe: 0, danger: 0, critical: 0, empty: 0, total: 0 };
    
    const counts = { safe: 0, danger: 0, critical: 0, empty: 0 };
    const seen = new Set<string>();
    
    // 统计当前楼栋的每个位置
    data.floors.forEach(floor => {
      data.rooms.forEach(room => {
        const key = `${selectedBuilding}-${floor}-${room}`;
        if (seen.has(key)) return;
        seen.add(key);
        
        const record = data.records.find(
          r => r.fields.楼栋号 === selectedBuilding &&
               r.fields.楼层 === floor &&
               r.fields.房号 === room
        );
        const status = getStatusFromRecord(record);
        counts[status]++;
      });
    });
    
    return { ...counts, total: data.floors.length * data.rooms.length };
  }, [data, selectedBuilding]);

  useEffect(() => {
    let retryTimeout: NodeJS.Timeout | null = null;

    async function fetchData() {
      try {
        const res = await fetch("/api/data");
        const json = await res.json();

        if (json.status === "pending") {
          setIsPending(true);
          retryTimeout = setTimeout(fetchData, 2000);
          return;
        }

        if (!res.ok) throw new Error("获取数据失败");

        setIsPending(false);
        const tableData: TableData = {
          buildings: json.buildings,
          floors: json.floors,
          rooms: json.rooms,
          records: json.records,
        };
        setData(tableData);
        if (tableData.buildings.length > 0 && !selectedBuilding) {
          setSelectedBuilding(tableData.buildings[0]);
        }
        setCountdown(REFRESH_INTERVAL);
      } catch (e) {
        setError(e instanceof Error ? e.message : "未知错误");
      } finally {
        setLoading(false);
      }
    }

    fetchData();

    const countdownInterval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          fetchData();
          return REFRESH_INTERVAL;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(countdownInterval);
      if (retryTimeout) clearTimeout(retryTimeout);
    };
  }, []);

  function getLatestRecord(building: string, floor: string, room: string): RecordData | undefined {
    if (!data) return undefined;
    return data.records.find(
      r => r.fields.楼栋号 === building && r.fields.楼层 === floor && r.fields.房号 === room
    );
  }

  function getAllRecords(building: string, floor: string, room: string): RecordData[] {
    if (!data) return [];
    return data.records.filter(
      r => r.fields.楼栋号 === building && r.fields.楼层 === floor && r.fields.房号 === room
    );
  }

  const selectedRecords = selectedCell
    ? getAllRecords(selectedCell.building, selectedCell.floor, selectedCell.room)
    : [];

  const selectedStatus = selectedRecords.length > 0 
    ? getStatusFromRecord(selectedRecords[0]) 
    : "empty";

  if (loading || (isPending && !data)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-slate-200 border-t-emerald-500 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600 font-medium">正在获取数据...</p>
          <p className="text-slate-400 text-sm mt-1">首次加载可能需要几秒钟</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <p className="text-slate-800 font-medium">加载失败</p>
          <p className="text-slate-500 text-sm mt-1">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const latestTime = data.records.length > 0 && data.records[0].fields.提交时间
    ? formatTime(data.records[0].fields.提交时间)
    : null;

  return (
    <div className="min-h-screen">
      {/* 顶部导航栏 */}
      <header className="bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 py-4">
          {/* 标题行 */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-bold">报平安</h1>
                <div className="flex items-center gap-3 text-xs text-slate-400">
                  {latestTime && <span>更新于 {latestTime}</span>}
                  <span className="flex items-center gap-1">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                    </span>
                    {countdown}s
                  </span>
                </div>
              </div>
            </div>
            <a
              href={process.env.NEXT_PUBLIC_SUBMIT_URL || "#"}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-semibold px-4 py-2 rounded-lg transition-all text-sm"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              提交信息
            </a>
          </div>

          {/* 统计仪表盘 */}
          <div className="flex gap-2 flex-wrap">
            <div className="stat-badge flex items-center gap-2 bg-red-500/20 text-red-400 px-3 py-1.5 rounded-lg text-sm font-medium">
              <div className="w-2 h-2 rounded-full bg-red-500"></div>
              紧急 {stats.critical}
            </div>
            <div className="stat-badge flex items-center gap-2 bg-amber-500/20 text-amber-400 px-3 py-1.5 rounded-lg text-sm font-medium">
              <div className="w-2 h-2 rounded-full bg-amber-500"></div>
              危险 {stats.danger}
            </div>
            <div className="stat-badge flex items-center gap-2 bg-emerald-500/20 text-emerald-400 px-3 py-1.5 rounded-lg text-sm font-medium">
              <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
              安全 {stats.safe}
            </div>
            <div className="stat-badge flex items-center gap-2 bg-slate-500/20 text-slate-400 px-3 py-1.5 rounded-lg text-sm font-medium">
              <div className="w-2 h-2 rounded-full bg-slate-500"></div>
              未报 {stats.empty}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex gap-6 flex-col lg:flex-row">
          {/* 左侧：楼栋标签 + 表格 */}
          <div className="flex-1">
            {/* 楼栋标签 - 与表格连接 */}
            <div className="flex">
              {data.buildings.map((building, idx) => (
                <button
                  key={building}
                  onClick={() => {
                    setSelectedBuilding(building);
                    setSelectedCell(null);
                  }}
                  className={`building-tab px-6 py-3 font-semibold text-sm transition-all ${
                    idx === 0 ? "rounded-tl-xl" : ""
                  } ${
                    selectedBuilding === building
                      ? "active bg-white text-slate-800 z-10"
                      : "bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700"
                  }`}
                >
                  {building}
                </button>
              ))}
              {/* 图例放在标签右侧 */}
              <div className="flex items-center gap-4 ml-auto text-xs text-slate-500">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded status-safe"></div>
                  <span>安全</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded status-danger"></div>
                  <span>危险</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded status-critical"></div>
                  <span>紧急</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded border-2 border-dashed border-slate-300"></div>
                  <span>未报</span>
                </div>
              </div>
            </div>

            {/* 表格 */}
            <div className="table-container bg-white rounded-2xl rounded-tl-none shadow-sm border border-slate-200 p-5 overflow-x-auto">
              <table className="w-full border-collapse" style={{ tableLayout: "fixed" }}>
                <thead>
                  <tr>
                    <th className="w-16 p-2 text-left text-slate-800 text-sm font-bold">
                      楼层
                    </th>
                    {data.rooms.map((room) => (
                      <th key={room} className="p-2 text-center text-slate-800 text-sm font-bold">
                        {room}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.floors.map((floor) => (
                    <tr key={floor} className="zebra-row">
                      <td className="p-2 text-sm font-bold text-slate-700">
                        {floor}
                      </td>
                      {data.rooms.map((room) => {
                        const record = getLatestRecord(selectedBuilding, floor, room);
                        const status = getStatusFromRecord(record);
                        const isSelected =
                          selectedCell?.building === selectedBuilding &&
                          selectedCell?.floor === floor &&
                          selectedCell?.room === room;

                        return (
                          <td key={room} className="p-1.5">
                            <button
                              onClick={() => setSelectedCell({ building: selectedBuilding, floor, room })}
                              className={`cell-button w-full h-12 rounded-lg flex items-center justify-center gap-1 text-white ${
                                status === "empty" ? "status-empty" : `status-${status}`
                              } ${isSelected ? "ring-2 ring-slate-800 ring-offset-2" : ""}`}
                            >
                              {status !== "empty" && (
                                <>
                                  <StatusIcon status={status} size={14} />
                                </>
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 右侧：详情面板 */}
          <div className="lg:w-96 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            {selectedCell ? (
              <div className="h-full flex flex-col">
                {/* 状态卡片横幅 */}
                <div className={`p-5 ${
                  selectedStatus === "critical" ? "status-banner-critical" :
                  selectedStatus === "danger" ? "status-banner-danger" :
                  selectedStatus === "safe" ? "status-banner-safe" :
                  "bg-slate-50"
                }`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-slate-500 text-sm">当前位置</span>
                    {selectedStatus !== "empty" && (
                      <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-bold ${
                        selectedStatus === "critical" ? "bg-red-500 text-white" :
                        selectedStatus === "danger" ? "bg-amber-500 text-white" :
                        "bg-emerald-500 text-white"
                      }`}>
                        <StatusIcon status={selectedStatus} size={12} />
                        {selectedStatus === "critical" ? "紧急" : selectedStatus === "danger" ? "危险" : "安全"}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                    <span className="text-lg font-bold text-slate-800">
                      {selectedCell.building} {selectedCell.floor} {selectedCell.room}
                    </span>
                  </div>
                </div>

                {/* 记录列表 - 时间轴样式 */}
                <div className="flex-1 p-5 overflow-y-auto custom-scrollbar">
                  {selectedRecords.length > 0 ? (
                    <div className="space-y-4">
                      <div className="text-xs text-slate-400 uppercase tracking-wider font-semibold mb-3">
                        历史记录 ({selectedRecords.length})
                      </div>
                      {selectedRecords.map((record, index) => {
                        const status = getStatusFromRecord(record);
                        return (
                          <div key={record.record_id} className="timeline-item pb-4">
                            <div className={`timeline-dot ${
                              status === "critical" ? "text-red-500 bg-red-500" :
                              status === "danger" ? "text-amber-500 bg-amber-500" :
                              "text-emerald-500 bg-emerald-500"
                            }`}></div>
                            
                            <div className="bg-slate-50 rounded-xl p-4">
                              <div className="flex items-center justify-between mb-2">
                                <span className={`text-sm font-semibold ${
                                  status === "critical" ? "text-red-600" :
                                  status === "danger" ? "text-amber-600" :
                                  "text-emerald-600"
                                }`}>
                                  {record.fields.安全状态}
                                </span>
                                {index === 0 && (
                                  <span className="text-xs bg-blue-100 text-blue-600 px-2 py-0.5 rounded-full font-medium">
                                    最新
                                  </span>
                                )}
                              </div>
                              
                              {record.fields.提交时间 && (
                                <div className="text-xs text-slate-400 mb-3">
                                  {formatTime(record.fields.提交时间)}
                                </div>
                              )}

                              <div className="space-y-2 text-sm">
                                {record.fields.受伤情况 && (
                                  <div className="flex gap-2">
                                    <span className="text-slate-400">受伤:</span>
                                    <span className="text-slate-700">{record.fields.受伤情况}</span>
                                  </div>
                                )}

                                {record.fields.特殊情况 && record.fields.特殊情况.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5 mt-2">
                                    {record.fields.特殊情况.map((item, i) => (
                                      <span key={i} className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded text-xs">
                                        {item}
                                      </span>
                                    ))}
                                  </div>
                                )}

                                {record.fields.补充说明 && record.fields.补充说明.length > 0 && (
                                  <div className="mt-2 p-2 bg-white rounded border border-slate-100 text-slate-600 text-xs italic">
                                    &ldquo;{record.fields.补充说明.map(s => s.text).join("")}&rdquo;
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center py-8">
                      <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                        <svg className="w-8 h-8 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </div>
                      <p className="text-slate-500 font-medium">暂无报平安记录</p>
                      <p className="text-slate-400 text-sm mt-1">该位置尚未提交信息</p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 min-h-[400px]">
                <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                  <svg className="w-10 h-10 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                  </svg>
                </div>
                <p className="text-slate-600 font-medium">选择查看详情</p>
                <p className="text-slate-400 text-sm mt-1">点击左侧网格中的单元格</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
