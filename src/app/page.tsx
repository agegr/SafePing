"use client";

import { useEffect, useState } from "react";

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
  if (status.startsWith("安全")) return "safe";
  if (status.startsWith("危险")) return "danger";
  if (status.startsWith("生命危险")) return "critical";
  return "empty";
}

function getStatusColor(status: SafetyStatus): string {
  switch (status) {
    case "safe":
      return "status-safe";
    case "danger":
      return "status-danger";
    case "critical":
      return "status-critical";
    default:
      return "bg-slate-200";
  }
}

function getStatusBgColor(status: SafetyStatus): string {
  switch (status) {
    case "safe":
      return "bg-green-500";
    case "danger":
      return "bg-orange-500";
    case "critical":
      return "bg-red-500";
    default:
      return "bg-slate-200";
  }
}

function getStatusText(status: SafetyStatus): string {
  switch (status) {
    case "safe":
      return "安全";
    case "danger":
      return "危险";
    case "critical":
      return "紧急";
    default:
      return "";
  }
}

function getStatusTextColor(status: SafetyStatus): string {
  switch (status) {
    case "safe":
      return "text-white";
    case "danger":
      return "text-white";
    case "critical":
      return "text-white";
    default:
      return "text-gray-400";
  }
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

  useEffect(() => {
    let retryTimeout: NodeJS.Timeout | null = null;

    async function fetchData() {
      try {
        const res = await fetch("/api/data");
        const json = await res.json();

        // 后端正在加载数据，2秒后重试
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

    // 每秒更新倒计时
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

  // 获取指定位置的记录（最新一条）
  function getLatestRecord(
    building: string,
    floor: string,
    room: string
  ): RecordData | undefined {
    if (!data) return undefined;
    // 记录已按时间从晚到早排序，取第一条匹配的
    return data.records.find(
      (r) =>
        r.fields.楼栋号 === building &&
        r.fields.楼层 === floor &&
        r.fields.房号 === room
    );
  }

  // 获取指定位置的所有记录
  function getAllRecords(
    building: string,
    floor: string,
    room: string
  ): RecordData[] {
    if (!data) return [];
    return data.records.filter(
      (r) =>
        r.fields.楼栋号 === building &&
        r.fields.楼层 === floor &&
        r.fields.房号 === room
    );
  }

  const selectedRecords = selectedCell
    ? getAllRecords(
        selectedCell.building,
        selectedCell.floor,
        selectedCell.room
      )
    : [];

  if (loading || (isPending && !data)) {
    return (
      <div className="min-h-screen">
        {/* 骨架屏 - 顶部标题栏 */}
        <header className="bg-gradient-to-r from-slate-800 to-slate-700 text-white py-6 px-4 shadow-lg">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center justify-between mb-2">
              <div className="h-9 w-32 bg-slate-600 rounded animate-pulse"></div>
              <div className="h-10 w-32 bg-slate-600 rounded-lg animate-pulse"></div>
            </div>
            <div className="h-5 w-64 bg-slate-600 rounded animate-pulse"></div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 py-6">
          {/* 骨架屏 - 楼栋标签 */}
          <div className="flex gap-2 mb-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 w-16 bg-slate-200 rounded-lg animate-pulse"></div>
            ))}
          </div>

          <div className="flex gap-6 flex-col lg:flex-row">
            {/* 骨架屏 - 表格 */}
            <div className="flex-1 bg-white rounded-xl shadow-md p-4">
              <div className="text-center text-slate-500 mb-4">
                <div className="flex items-center justify-center gap-2">
                  <div className="w-5 h-5 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin"></div>
                  <span>正在获取数据...</span>
                </div>
              </div>
              <table className="w-full border-collapse table-fixed">
                <thead>
                  <tr>
                    <th className="w-14 p-2 border-b-2 border-slate-200">
                      <div className="h-5 bg-slate-200 rounded animate-pulse"></div>
                    </th>
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                      <th key={i} className="p-2 border-b-2 border-slate-200">
                        <div className="h-5 bg-slate-200 rounded animate-pulse"></div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((row) => (
                    <tr key={row}>
                      <td className="p-2 border-b border-slate-100">
                        <div className="h-5 bg-slate-100 rounded animate-pulse"></div>
                      </td>
                      {[1, 2, 3, 4, 5, 6].map((col) => (
                        <td key={col} className="p-1 border-b border-slate-100">
                          <div className="h-10 bg-slate-100 rounded animate-pulse"></div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 骨架屏 - 详情面板 */}
            <div className="lg:w-80 bg-white rounded-xl shadow-md p-4">
              <div className="h-6 w-24 bg-slate-200 rounded animate-pulse mb-4"></div>
              <div className="h-5 w-full bg-slate-100 rounded animate-pulse"></div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg text-red-600">错误: {error}</div>
      </div>
    );
  }

  if (!data) return null;

  // 获取最新记录的时间
  const latestTime = data.records.length > 0 && data.records[0].fields.提交时间
    ? formatTime(data.records[0].fields.提交时间)
    : null;

  return (
    <div className="min-h-screen pb-8">
      {/* 顶部标题栏 */}
      <header className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white py-6 px-4 shadow-xl relative overflow-hidden">
        {/* 装饰背景 */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 left-1/4 w-64 h-64 bg-amber-500 rounded-full blur-3xl"></div>
          <div className="absolute bottom-0 right-1/4 w-48 h-48 bg-blue-500 rounded-full blur-3xl"></div>
        </div>
        <div className="max-w-7xl mx-auto relative">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center shadow-lg">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight">报平安</h1>
            </div>
            <a
              href={process.env.NEXT_PUBLIC_SUBMIT_URL || "#"}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-semibold px-5 py-2.5 rounded-xl transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              我要提交信息
            </a>
          </div>
          <div className="flex items-center gap-4 text-sm text-slate-400">
            <span className="flex items-center gap-1.5">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              共 {data.records.length} 条记录
            </span>
            {latestTime && (
              <span className="flex items-center gap-1.5">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                最后更新: {latestTime}
              </span>
            )}
            <span className="flex items-center gap-2 bg-slate-800/50 px-3 py-1 rounded-full">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-emerald-400">{countdown}秒</span>后刷新
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* 楼栋标签 */}
        <div className="flex gap-3 mb-8 flex-wrap">
          {data.buildings.map((building) => (
            <button
              key={building}
              onClick={() => {
                setSelectedBuilding(building);
                setSelectedCell(null);
              }}
              className={`building-tab px-6 py-3 rounded-xl font-semibold ${
                selectedBuilding === building
                  ? "active bg-gradient-to-r from-slate-800 to-slate-700 text-white"
                  : "bg-white text-slate-600 hover:text-slate-800 border border-slate-200"
              }`}
            >
              {building}
            </button>
          ))}
        </div>

        <div className="flex gap-6 flex-col lg:flex-row">
          {/* 网格表格 */}
          <div className="flex-1 bg-white rounded-2xl shadow-lg p-6 overflow-x-auto border border-slate-100">
            <table className="w-full border-collapse table-fixed">
              <thead>
                <tr>
                  <th className="w-16 p-3 text-left text-slate-500 text-sm font-semibold">
                    楼层
                  </th>
                  {data.rooms.map((room) => (
                    <th
                      key={room}
                      className="p-3 text-center text-slate-500 text-sm font-semibold"
                    >
                      {room}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.floors.map((floor, floorIdx) => (
                  <tr key={floor} className={floorIdx % 2 === 0 ? "bg-slate-50/50" : ""}>
                    <td className="p-3 text-sm font-semibold text-slate-600">
                      {floor}
                    </td>
                    {data.rooms.map((room) => {
                      const record = getLatestRecord(
                        selectedBuilding,
                        floor,
                        room
                      );
                      const status = getStatusFromRecord(record);
                      const isSelected =
                        selectedCell?.building === selectedBuilding &&
                        selectedCell?.floor === floor &&
                        selectedCell?.room === room;

                      return (
                        <td key={room} className="p-1.5">
                          <button
                            onClick={() =>
                              setSelectedCell({
                                building: selectedBuilding,
                                floor,
                                room,
                              })
                            }
                            className={`cell-button w-full h-11 rounded-lg flex items-center justify-center shadow-sm ${getStatusColor(
                              status
                            )} ${getStatusTextColor(status)} ${
                              isSelected
                                ? "ring-2 ring-slate-800 ring-offset-2 scale-105"
                                : ""
                            }`}
                          >
                            <span className="text-xs font-semibold tracking-wide">
                              {getStatusText(status)}
                            </span>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 详情面板 */}
          <div className="lg:w-96 bg-white rounded-2xl shadow-lg p-6 border border-slate-100">
            <div className="flex items-center gap-2 mb-5 pb-4 border-b border-slate-100">
              <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h2 className="text-lg font-bold text-slate-800">详情信息</h2>
            </div>

            {selectedCell ? (
              <div>
                <div className="flex items-center gap-2 mb-5 p-3 bg-gradient-to-r from-slate-100 to-slate-50 rounded-xl">
                  <svg className="w-5 h-5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <span className="font-semibold text-slate-700">
                    {selectedCell.building} {selectedCell.floor} {selectedCell.room}
                  </span>
                </div>

                {selectedRecords.length > 0 ? (
                  <div className="space-y-4 max-h-[55vh] overflow-y-auto custom-scrollbar pr-2">
                    {selectedRecords.map((record, index) => {
                      const status = getStatusFromRecord(record);
                      return (
                        <div
                          key={record.record_id}
                          className="detail-card p-4 bg-white rounded-xl border-2 border-slate-100"
                        >
                          <div className="flex items-center gap-2 mb-3">
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-bold shadow-sm ${getStatusBgColor(
                                status
                              )} ${getStatusTextColor(status)}`}
                            >
                              {record.fields.安全状态}
                            </span>
                            {index === 0 && (
                              <span className="px-3 py-1 rounded-full text-xs font-bold bg-gradient-to-r from-blue-500 to-indigo-500 text-white shadow-sm">
                                最新
                              </span>
                            )}
                          </div>

                          <div className="space-y-2.5 text-sm">
                            {record.fields.提交时间 && (
                              <div className="flex items-center gap-2 text-slate-500">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                {formatTime(record.fields.提交时间)}
                              </div>
                            )}

                            {record.fields.受伤情况 && (
                              <div className="flex items-start gap-2">
                                <span className="text-slate-400 shrink-0">受伤:</span>
                                <span className="text-slate-700 font-medium">
                                  {record.fields.受伤情况}
                                </span>
                              </div>
                            )}

                            {record.fields.特殊情况 &&
                              record.fields.特殊情况.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                  {record.fields.特殊情况.map((item, i) => (
                                    <span key={i} className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full text-xs font-medium">
                                      {item}
                                    </span>
                                  ))}
                                </div>
                              )}

                            {record.fields.补充说明 &&
                              record.fields.补充说明.length > 0 && (
                                <div className="p-2.5 bg-slate-50 rounded-lg text-slate-600 italic">
                                  &ldquo;{record.fields.补充说明.map((s) => s.text).join("")}&rdquo;
                                </div>
                              )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <svg className="w-12 h-12 mx-auto text-slate-200 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <p className="text-slate-400">暂无报平安记录</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12">
                <svg className="w-16 h-16 mx-auto text-slate-200 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                </svg>
                <p className="text-slate-400">点击单元格查看详情</p>
              </div>
            )}
          </div>
        </div>

        {/* 图例 */}
        <div className="mt-8 flex gap-4 justify-center">
          <div className="legend-item flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-slate-100">
            <div className="w-4 h-4 rounded-md status-safe shadow-sm"></div>
            <span className="text-slate-600 text-sm font-medium">安全</span>
          </div>
          <div className="legend-item flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-slate-100">
            <div className="w-4 h-4 rounded-md status-danger shadow-sm"></div>
            <span className="text-slate-600 text-sm font-medium">危险</span>
          </div>
          <div className="legend-item flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-slate-100">
            <div className="w-4 h-4 rounded-md bg-red-500 shadow-sm"></div>
            <span className="text-slate-600 text-sm font-medium">紧急</span>
          </div>
          <div className="legend-item flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-slate-100">
            <div className="w-4 h-4 rounded-md bg-slate-200 shadow-sm"></div>
            <span className="text-slate-600 text-sm font-medium">未报告</span>
          </div>
        </div>
      </main>
    </div>
  );
}

