const FEISHU_APP_ID = process.env.FEISHU_APP_ID!;
const FEISHU_APP_SECRET = process.env.FEISHU_APP_SECRET!;
const FEISHU_APP_TOKEN = process.env.FEISHU_APP_TOKEN!;
const FEISHU_TABLE_ID = process.env.FEISHU_TABLE_ID!;
const FEISHU_VIEW_ID = process.env.FEISHU_VIEW_ID!;

let accessToken: string | null = null;
let tokenExpireTime = 0;

async function logApiCall<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const start = Date.now();
  try {
    const result = await fn();
    console.log(`[Feishu API] ${name}: ${Date.now() - start}ms`);
    return result;
  } catch (error) {
    console.error(`[Feishu API] ${name} 失败: ${Date.now() - start}ms`, error);
    throw error;
  }
}

export async function getAccessToken(): Promise<string> {
  const now = Date.now();
  // 如果 token 还有超过 15 分钟有效期，直接返回
  if (accessToken && tokenExpireTime - now > 15 * 60 * 1000) {
    return accessToken;
  }

  return logApiCall("获取 access_token", async () => {
    const res = await fetch(
      "https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          app_id: FEISHU_APP_ID,
          app_secret: FEISHU_APP_SECRET,
        }),
        cache: "no-store",
      }
    );

    const data = await res.json();
    if (data.code !== 0) {
      throw new Error(`获取 token 失败: ${data.msg}`);
    }

    accessToken = data.tenant_access_token;
    tokenExpireTime = now + data.expire * 1000;
    return accessToken!;
  });
}

export interface FieldOption {
  id: string;
  name: string;
  color: number;
}

export interface Field {
  field_id: string;
  field_name: string;
  type: number;
  ui_type: string;
  property?: {
    options?: FieldOption[];
  };
}

export async function getFields(): Promise<Field[]> {
  const token = await getAccessToken();

  return logApiCall("获取字段", async () => {
    const res = await fetch(
      `https://open.feishu.cn/open-apis/bitable/v1/apps/${FEISHU_APP_TOKEN}/tables/${FEISHU_TABLE_ID}/fields?page_size=100&view_id=${FEISHU_VIEW_ID}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      }
    );

    const data = await res.json();
    if (data.code !== 0) {
      throw new Error(`获取字段失败: ${data.msg}`);
    }

    return data.data.items as Field[];
  });
}

export interface Record {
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
    审核?: string;
  };
}

export async function getRecords(): Promise<Record[]> {
  const token = await getAccessToken();
  const allRecords: Record[] = [];
  let pageToken: string | undefined;

  do {
    const records = await logApiCall(
      `获取记录${pageToken ? " (续)" : ""}`,
      async () => {
        const url = new URL(
          `https://open.feishu.cn/open-apis/bitable/v1/apps/${FEISHU_APP_TOKEN}/tables/${FEISHU_TABLE_ID}/records/search`
        );
        url.searchParams.set("page_size", "500");
        if (pageToken) {
          url.searchParams.set("page_token", pageToken);
        }

        const res = await fetch(url.toString(), {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ view_id: FEISHU_VIEW_ID }),
          cache: "no-store",
        });

        const data = await res.json();
        if (data.code !== 0) {
          throw new Error(`获取记录失败: ${data.msg}`);
        }

        pageToken = data.data.has_more ? data.data.page_token : undefined;
        return data.data.items as Record[];
      }
    );

    allRecords.push(...records);
  } while (pageToken);

  return allRecords;
}

export interface TableData {
  buildings: string[];
  floors: string[];
  rooms: string[];
  records: Record[];
}

export async function getTableData(): Promise<TableData> {
  const [fields, records] = await Promise.all([getFields(), getRecords()]);

  // 从字段中提取选项
  const buildingField = fields.find((f) => f.field_name === "楼栋号");
  const floorField = fields.find((f) => f.field_name === "楼层");
  const roomField = fields.find((f) => f.field_name === "房号");

  const buildings =
    buildingField?.property?.options?.map((o) => o.name) || [];
  const floors = floorField?.property?.options?.map((o) => o.name) || [];
  const rooms = roomField?.property?.options?.map((o) => o.name) || [];

  // 只返回审核通过的记录
  const publicRecords = records.filter((r) => r.fields.审核 === "公开");

  return { buildings, floors, rooms, records: publicRecords };
}

