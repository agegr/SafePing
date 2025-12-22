import { NextResponse } from "next/server";
import { getCachedDataAsync } from "@/lib/cache";
import { getTableData, TableData } from "@/lib/feishu";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = getCachedDataAsync<TableData>("table-data", getTableData);

    if (result.status === "pending") {
      return NextResponse.json({ status: "pending" }, { status: 202 });
    }

    return NextResponse.json({ status: "ready", ...result.data });
  } catch (error) {
    console.error("获取数据失败:", error);
    return NextResponse.json(
      { error: "获取数据失败" },
      { status: 500 }
    );
  }
}
