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
      return "bg-green-500";
    case "danger":
      return "bg-orange-500";
    case "critical":
      return "bg-red-500";
    default:
      return "bg-gray-200";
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
    <div className="min-h-screen">
      {/* 顶部标题栏 */}
      <header className="bg-gradient-to-r from-slate-800 to-slate-700 text-white py-6 px-4 shadow-lg">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-2xl md:text-3xl font-bold">报平安</h1>
            <a
              href={process.env.NEXT_PUBLIC_SUBMIT_URL || "#"}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block bg-amber-500 hover:bg-amber-400 text-slate-900 font-semibold px-5 py-2.5 rounded-lg transition-colors shadow-md"
            >
              我要提交信息
            </a>
          </div>
          <div className="flex items-center gap-4 text-sm text-slate-300">
            <span>共 {data.records.length} 条记录</span>
            {latestTime && <span>最后更新: {latestTime}</span>}
            <span className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
              </span>
              {countdown}秒后刷新
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* 楼栋标签 */}
        <div className="flex gap-2 mb-6 flex-wrap">
          {data.buildings.map((building) => (
            <button
              key={building}
              onClick={() => {
                setSelectedBuilding(building);
                setSelectedCell(null);
              }}
              className={`px-5 py-2.5 rounded-lg font-medium transition-all ${
                selectedBuilding === building
                  ? "bg-slate-800 text-white shadow-md"
                  : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200"
              }`}
            >
              {building}
            </button>
          ))}
        </div>

        <div className="flex gap-6 flex-col lg:flex-row">
          {/* 网格表格 */}
          <div className="flex-1 bg-white rounded-xl shadow-md p-4 overflow-x-auto">
            <table className="w-full border-collapse table-fixed">
              <thead>
                <tr>
                  <th className="w-14 p-2 text-left text-slate-600 text-sm font-semibold border-b-2 border-slate-200">
                    楼层
                  </th>
                  {data.rooms.map((room) => (
                    <th
                      key={room}
                      className="p-2 text-center text-slate-600 text-sm font-semibold border-b-2 border-slate-200"
                    >
                      {room}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.floors.map((floor) => (
                  <tr key={floor}>
                    <td className="p-2 text-sm font-medium text-slate-700 border-b border-slate-100">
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
                        <td
                          key={room}
                          className="p-1 border-b border-slate-100"
                        >
                          <button
                            onClick={() =>
                              setSelectedCell({
                                building: selectedBuilding,
                                floor,
                                room,
                              })
                            }
                            className={`w-full h-10 rounded flex items-center justify-center transition-all ${getStatusColor(
                              status
                            )} ${getStatusTextColor(status)} ${
                              isSelected
                                ? "ring-2 ring-slate-800 ring-offset-1"
                                : "hover:opacity-80"
                            }`}
                          >
                            <span className="text-xs font-medium">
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
          <div className="lg:w-80 bg-white rounded-xl shadow-md p-4">
            <h2 className="text-lg font-semibold text-slate-800 mb-4 pb-3 border-b border-slate-200">
              详情信息
            </h2>

            {selectedCell ? (
              <div>
                <div className="text-sm text-slate-600 mb-4">
                  {selectedCell.building} {selectedCell.floor}{" "}
                  {selectedCell.room}
                </div>

                {selectedRecords.length > 0 ? (
                  <div className="space-y-4 max-h-[60vh] overflow-y-auto">
                    {selectedRecords.map((record, index) => {
                      const status = getStatusFromRecord(record);
                      return (
                        <div
                          key={record.record_id}
                          className="p-4 bg-slate-50 rounded-lg border border-slate-100"
                        >
                          <div className="flex items-center gap-2 mb-3">
                            <span
                              className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(
                                status
                              )} ${getStatusTextColor(status)}`}
                            >
                              {record.fields.安全状态}
                            </span>
                            {index === 0 && (
                              <span className="px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-700">
                                最新
                              </span>
                            )}
                          </div>

                          <div className="space-y-2 text-sm">
                            {record.fields.提交时间 && (
                              <p className="text-slate-500">
                                提交时间:{" "}
                                {formatTime(record.fields.提交时间)}
                              </p>
                            )}

                            {record.fields.受伤情况 && (
                              <p>
                                <span className="text-slate-500">
                                  受伤情况:
                                </span>{" "}
                                <span className="text-slate-800">
                                  {record.fields.受伤情况}
                                </span>
                              </p>
                            )}

                            {record.fields.特殊情况 &&
                              record.fields.特殊情况.length > 0 && (
                                <p>
                                  <span className="text-slate-500">
                                    特殊情况:
                                  </span>{" "}
                                  <span className="text-slate-800">
                                    {record.fields.特殊情况.join("、")}
                                  </span>
                                </p>
                              )}

                            {record.fields.补充说明 &&
                              record.fields.补充说明.length > 0 && (
                                <p>
                                  <span className="text-slate-500">
                                    补充说明:
                                  </span>{" "}
                                  <span className="text-slate-800">
                                    {record.fields.补充说明
                                      .map((s) => s.text)
                                      .join("")}
                                  </span>
                                </p>
                              )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-slate-400 text-center py-8">
                    暂无报平安记录
                  </p>
                )}
              </div>
            ) : (
              <p className="text-slate-400 text-center py-8">
                点击单元格查看详情
              </p>
            )}
          </div>
        </div>

        {/* 图例 */}
        <div className="mt-6 flex gap-6 justify-center text-sm">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-green-500"></div>
            <span className="text-slate-600">安全</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-orange-500"></div>
            <span className="text-slate-600">危险</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-red-500"></div>
            <span className="text-slate-600">紧急</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-gray-200"></div>
            <span className="text-slate-600">未报告</span>
          </div>
        </div>
      </main>
    </div>
  );
}

