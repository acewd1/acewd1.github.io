// 사용자 의견을 Slack #qa-feedback 웹훅으로 보낸다 — Cloudflare Worker·Firebase 없는 서버용 (Email Worker 포함).
// 정본: ~/FlutterProjects/tools/qa/telegram/server/qa_relay_core.ts — qa_relay.ts(Firebase 판)의 글 형식·마스킹과 같다(둘을 함께 고친다).
// 앱 Worker 에 그대로 복사해서 쓴다.
//
// 설정: Worker secret QA_FEEDBACK_WEBHOOK_URL (wrangler secret put — 값은 출력·커밋 금지). 없으면 아무 일도 안 한다.
// 쓰는 법:  ctx.waitUntil(relayFeedbackToQa({app: "globalist", name: "Globalist Notes", id: "web-<저장 id>", message, meta}, env.QA_FEEDBACK_WEBHOOK_URL).catch(() => {}));
// - 응답(상태 코드·본문)은 바꾸지 않는다. 사용자 응답을 기다리게 하지 않으려면 ctx.waitUntil 로.
// - 저장(D1 등)을 먼저 하고 그 id 를 꼬리표에 쓴다 → 중계가 실패해도 의견은 남고, route.py 가 같은 id 를 두 번 넘기지 않는다.
// - 개인정보: 메시지 속 이메일·전화를 가리고, 메타데이터는 허용 목록만 보낸다. 연락처 칸은 meta 에 넣지 말고 maskText 를 거쳐 message 에 붙인다.

const META_KEYS = [
  "app_version", "appVersion", "build_number", "buildNumber", "platform", "os", "os_version", "osVersion",
  "locale", "localeCode", "language", "route", "entry_point", "source", "source_screen", "source_tab",
  "screen", "category", "rating", "device_model", "deviceModel", "isPremium",
];
const MAX_MESSAGE = 3000;

function webhookUrl(raw0?: string): string {
  const raw = String(raw0 || "").trim();
  return raw.startsWith("https://hooks.slack.com/") ? raw : "";
}

// 순서: 이메일 → 날짜 빼 두기 → 전화(2026-11-28, route.py c9c2e7b 와 같은 규칙).
// 날짜(2023-08-31)는 전화로 가리지 않는다. 날짜를 이메일보다 먼저 빼면 'kim2023-08-31@naver.com' 이 안 가려진다.
export function maskText(text: unknown): string {
  const dates: string[] = [];
  return String(text || "")
    .replace(/\x00/g, "")
    .replace(/([A-Za-z0-9._%+-]+)@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, (_m: string, local: string, domain: string) =>
      `${local.length <= 4 ? "****" : `${local.slice(0, 2)}***${local.slice(-2)}`}@${domain}`)
    .replace(/(?<![0-9\-])(?:19|20)[0-9]{2}-(?:0?[1-9]|1[0-2])-(?:0?[1-9]|[12][0-9]|3[01])(?![0-9]|-[0-9])/g, (d: string) => {
      dates.push(d);
      return `\x00${dates.length - 1}\x00`;
    })
    .replace(/\+?\d[\d\s\-()]{7,}\d/g, "[redacted-phone]")
    .replace(/\x00(\d+)\x00/g, (_m: string, n: string) => dates[Number(n)]);
}

function slackEscape(text: unknown): string {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

type Rec = Record<string, any>;

function pickMeta(source: Rec): string[] {
  const out: string[] = [];
  const visit = (obj: Rec | undefined) => {
    if (!obj || typeof obj !== "object") return;
    for (const key of META_KEYS) {
      const v = obj[key];
      if (v !== undefined && v !== null && typeof v !== "object" && String(v).trim()) {
        out.push(`${key}: ${String(v).trim().slice(0, 120)}`);
      }
    }
  };
  visit(source);
  visit(source && source.client);   // TJ 등은 기기 정보를 client 아래에 둔다
  visit(source && source.metadata);
  return [...new Set(out)];
}

export interface RelayArgs {app: string; name?: string; id: string; message: unknown; meta?: Rec; timeoutMs?: number}

export function buildText({app, name, id, message, meta}: RelayArgs): string {
  const body = maskText(String(message || "").trim()).slice(0, MAX_MESSAGE) || "(빈 의견)";
  const lines = [`🗣 *${slackEscape(name || app)}* 사용자 의견 · \`qa:${app}:${id}\``, "", slackEscape(body)];
  const m = pickMeta(meta || {});
  if (m.length) lines.push("", ...m.map((x) => `• ${slackEscape(maskText(x))}`));
  return lines.join("\n");
}

export class QaRelayError extends Error {
  retryable: boolean;
  constructor(message: string, retryable: boolean) {
    super(message);
    this.name = "QaRelayError";
    this.retryable = retryable;
  }
}

// HTTP 함수·워커용. 실패하면 QaRelayError 를 던진다 — 부르는 쪽에서 잡아 무시한다.
// 출시 중인 앱이 부르는 함수는 응답(상태 코드·본문)을 절대 바꾸지 말 것: try/catch 로 감싸고 timeoutMs 는 3000 정도로.
export async function relayFeedbackToQa({app, name, id, message, meta, timeoutMs = 10000}: RelayArgs, webhook?: string): Promise<string> {
  const url = webhookUrl(webhook);
  if (!url) return "unconfigured";
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({text: buildText({app, name, id, message, meta}), unfurl_links: false}),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error: any) {
    throw new QaRelayError(`request_error: ${error && error.name}`, true);   // 메시지에 주소가 섞일 수 있어 이름만
  }
  if (res.ok) return "sent";
  throw new QaRelayError(`HTTP_${res.status}`, res.status === 429 || res.status >= 500);
}

