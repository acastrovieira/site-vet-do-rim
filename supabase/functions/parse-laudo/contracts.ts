import type { LaudoIaErrorCode } from "./database.types.ts";

export const MAX_REQUEST_BYTES = 4 * 1024;
export const MAX_PDF_BYTES = 10 * 1024 * 1024;
export const MAX_PROVIDER_RESPONSE_BYTES = 512 * 1024;

const MAX_SCHEMA_DEPTH = 12;
const MAX_SCHEMA_ARRAY_ITEMS = 100;
const MAX_SCHEMA_STRING_BYTES = 2048;
const MAX_REGISTRATION_STRING_BYTES = 256;
const MAX_CLINICAL_NUMBER = 100_000_000;
// Intencional: a regex existe justamente para rejeitar caracteres de controle
// em strings vindas do modelo e do cadastro.
// deno-lint-ignore no-control-regex
const CONTROL_CHAR_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;
const textEncoder = new TextEncoder();
const ISO_CIVIL_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

type JsonSchema = {
  type?: string | string[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  additionalProperties?: boolean;
  items?: JsonSchema;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function isIsoCivilDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = ISO_CIVIL_DATE_RE.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function assertProviderCivilDates(value: Record<string, unknown>): void {
  for (const key of ["data_coleta", "data_resultado"] as const) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
    const date = value[key];
    if (date !== null && !isIsoCivilDate(date)) {
      throw new Error(`Resposta da IA com data civil invalida em $.${key}.`);
    }
  }
}

async function readBoundedText(
  stream: ReadableStream<Uint8Array> | null,
  maxBytes: number,
): Promise<string | null> {
  if (!stream) return "";

  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel("body_limit_exceeded");
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export function getCorsHeaders(
  origin: string | null,
  allowedOrigins: readonly string[],
): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Cache-Control": "no-store",
  };

  if (origin && allowedOrigins.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }

  return headers;
}

export async function readRequestBody(
  req: Request,
): Promise<{ laudoId: unknown } | null> {
  const mediaType = req.headers.get("Content-Type")
    ?.split(";", 1)[0]
    ?.trim()
    .toLowerCase();
  if (mediaType !== "application/json") return null;

  const contentLength = req.headers.get("Content-Length");
  if (contentLength) {
    if (!/^\d+$/.test(contentLength)) return null;
    if (Number(contentLength) > MAX_REQUEST_BYTES) return null;
  }

  let raw: string | null;
  try {
    raw = await readBoundedText(req.body, MAX_REQUEST_BYTES);
  } catch {
    return null;
  }
  if (raw === null) return null;

  try {
    const value = JSON.parse(raw);
    if (!isRecord(value)) return null;
    if (
      Object.keys(value).length !== 1
      || !Object.prototype.hasOwnProperty.call(value, "laudoId")
    ) {
      return null;
    }
    return { laudoId: value.laudoId };
  } catch {
    return null;
  }
}

export async function readBoundedJsonResponse(
  response: Response,
  maxBytes = MAX_PROVIDER_RESPONSE_BYTES,
): Promise<unknown> {
  const contentLength = response.headers.get("Content-Length");
  if (contentLength && /^\d+$/.test(contentLength) && Number(contentLength) > maxBytes) {
    await response.body?.cancel("body_limit_exceeded");
    throw new Error("Resposta da IA excedeu o limite permitido.");
  }

  let raw: string | null;
  try {
    raw = await readBoundedText(response.body, maxBytes);
  } catch {
    throw new Error("Resposta da IA fora do formato esperado.");
  }
  if (raw === null) throw new Error("Resposta da IA excedeu o limite permitido.");

  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("Resposta da IA fora do formato esperado.");
  }
}

function valueMatchesType(value: unknown, type: string): boolean {
  switch (type) {
    case "null":
      return value === null;
    case "object":
      return isRecord(value);
    case "array":
      return Array.isArray(value);
    case "string":
      return typeof value === "string";
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "integer":
      return typeof value === "number" && Number.isSafeInteger(value);
    case "boolean":
      return typeof value === "boolean";
    default:
      return false;
  }
}

export function assertJsonMatchesSchema(
  value: unknown,
  schema: JsonSchema,
  path = "$",
  depth = 0,
): void {
  if (depth > MAX_SCHEMA_DEPTH) {
    throw new Error("Resposta da IA excedeu a profundidade permitida.");
  }

  const allowedTypes = Array.isArray(schema.type)
    ? schema.type
    : schema.type
    ? [schema.type]
    : [];
  if (allowedTypes.length === 0 || !allowedTypes.some((type) => valueMatchesType(value, type))) {
    throw new Error(`Resposta da IA com tipo invalido em ${path}.`);
  }
  if (value === null) return;

  if (typeof value === "string") {
    if (CONTROL_CHAR_RE.test(value)) {
      throw new Error(`Resposta da IA com caractere invalido em ${path}.`);
    }
    const maxBytes = path.startsWith("$.paciente.") || path === "$.laboratorio"
      ? MAX_REGISTRATION_STRING_BYTES
      : MAX_SCHEMA_STRING_BYTES;
    if (textEncoder.encode(value).byteLength > maxBytes) {
      throw new Error(`Resposta da IA com texto excessivo em ${path}.`);
    }
    return;
  }

  if (typeof value === "number") {
    if (value < 0 || value >= MAX_CLINICAL_NUMBER) {
      throw new Error(`Resposta da IA com valor numerico fora dos limites em ${path}.`);
    }
    return;
  }

  if (Array.isArray(value)) {
    if (value.length > MAX_SCHEMA_ARRAY_ITEMS) {
      throw new Error(`Resposta da IA com lista excessiva em ${path}.`);
    }
    if (!schema.items) throw new Error(`Resposta da IA sem contrato de lista em ${path}.`);
    value.forEach((item, index) => {
      assertJsonMatchesSchema(item, schema.items as JsonSchema, `${path}[${index}]`, depth + 1);
    });
    return;
  }

  if (!isRecord(value)) return;

  const properties = schema.properties ?? {};
  for (const requiredKey of schema.required ?? []) {
    if (!Object.prototype.hasOwnProperty.call(value, requiredKey)) {
      throw new Error(`Resposta da IA sem campo obrigatorio em ${path}.${requiredKey}.`);
    }
  }

  if (schema.additionalProperties === false) {
    const unknownKey = Object.keys(value).find((key) => !(key in properties));
    if (unknownKey) {
      throw new Error(`Resposta da IA com campo desconhecido em ${path}.${unknownKey}.`);
    }
  }

  for (const [key, childValue] of Object.entries(value)) {
    const childSchema = properties[key];
    if (childSchema) {
      assertJsonMatchesSchema(childValue, childSchema, `${path}.${key}`, depth + 1);
    }
  }
}

export function containClinicalInference(
  value: unknown,
  schema: JsonSchema,
): Record<string, unknown> {
  assertJsonMatchesSchema(value, schema);
  const result = value as Record<string, unknown>;
  assertProviderCivilDates(result);
  const interpretation = result["interpretacao_ia"] as Record<string, unknown>;

  return {
    ...result,
    interpretacao_ia: {
      ...interpretation,
      estadiamento_iris_sugerido: null,
    },
  };
}

// ── ITER-002: orçamento de tempo, retentativa e leitura da resposta ─────────
//
// Tudo abaixo é puro (sem Deno, sem rede própria): recebe fetch/relógio/sleep
// por parâmetro para ser testado no Node (web/tests/unit) com respostas
// simuladas do provedor.

/**
 * D2 (decisão do @data-engineer + @dev). A lease do claim é de 180 s
 * (migration 20261201120200). O orçamento da função, contado a partir de
 * ANTES da chamada a claim_laudo_ia (portanto também cobre a latência do
 * próprio claim), é:
 *
 * - PROVIDER_BUDGET_MS (120 s): download do PDF + todas as tentativas ao
 *   provedor + backoff. Prazo global único; nenhuma tentativa começa ou
 *   continua depois dele.
 * - FINALIZE_CUTOFF_MS (135 s): finalize_laudo_ia só é chamado se ainda
 *   estivermos antes deste instante. Fica abaixo do "request idle timeout" de
 *   150 s das Edge Functions do Supabase (depois dele o cliente recebe 504 e
 *   não sabe o desfecho) e com 45 s de folga em relação à lease de 180 s.
 *
 * Fonte do limite de 150 s: documentação pública "Edge Functions limits"
 * (supabase/supabase, apps/docs/content/guides/functions/limits.mdx, branch
 * master, consultada em 2026-12-01): wall clock 150 s no plano Free e 400 s
 * nos planos pagos; request idle timeout 150 s em todos os planos.
 */
export const LAUDO_IA_LEASE_MS = 180_000;
export const PROVIDER_BUDGET_MS = 120_000;
export const FINALIZE_CUTOFF_MS = 135_000;
export const PROVIDER_ATTEMPT_TIMEOUT_MS = 45_000;
export const PROVIDER_MAX_ATTEMPTS = 3;
/** Não vale abrir uma tentativa com menos tempo do que isto. */
export const PROVIDER_MIN_ATTEMPT_MS = 5_000;
export const PROVIDER_BACKOFF_BASE_MS = 2_000;

/**
 * D6. Limite de tokens de saída pedido ao provedor. Ver justificativa no Dev
 * Agent Record da ITER-002: o JSON do schema econômico tem ~40 campos
 * (~0,6-1 mil tokens); o modo com interpretação acrescenta texto livre; nos
 * modelos Gemini 2.5 os tokens de raciocínio ("thinking") consomem o MESMO
 * limite. 8192 dá folga para os dois casos e ainda limita custo e tamanho
 * (≈ 32 KiB de texto, bem abaixo dos 256 KiB aceitos por resultado).
 */
export const MAX_OUTPUT_TOKENS = 8192;

export class ProviderFailure extends Error {
  readonly errorCode: LaudoIaErrorCode;
  readonly retryable: boolean;

  constructor(message: string, errorCode: LaudoIaErrorCode, retryable: boolean) {
    super(message);
    this.name = "ProviderFailure";
    this.errorCode = errorCode;
    this.retryable = retryable;
  }
}

/**
 * Bucketiza o status HTTP de um provedor de IA na allowlist de error_code.
 * 429 => rate limit (recuperável); 5xx => indisponibilidade transitória
 * (recuperável); demais 4xx => resposta rejeitada (terminal).
 */
export function providerStatusFailure(provider: string, status: number): ProviderFailure {
  if (status === 429) {
    return new ProviderFailure(`${provider} retornou erro 429.`, "provider_rate_limited", true);
  }
  if (status >= 500) {
    return new ProviderFailure(`${provider} retornou erro ${status}.`, "provider_unavailable", true);
  }
  return new ProviderFailure(`${provider} retornou erro ${status}.`, "provider_rejected", false);
}

export function isTimeoutError(error: unknown): boolean {
  return typeof error === "object"
    && error !== null
    && "name" in error
    && ((error as { name?: unknown }).name === "TimeoutError" || (error as { name?: unknown }).name === "AbortError");
}

export function deadlineExceededFailure(): ProviderFailure {
  return new ProviderFailure(
    "Orçamento de tempo do processamento esgotado.",
    "provider_timeout",
    true,
  );
}

export interface Deadline {
  readonly startedAt: number;
  readonly budgetMs: number;
  /** Milissegundos restantes (nunca negativo). */
  remaining(): number;
  expired(): boolean;
  elapsed(): number;
}

export function createDeadline(budgetMs: number, now: () => number = Date.now): Deadline {
  const startedAt = now();
  return {
    startedAt,
    budgetMs,
    remaining: () => Math.max(0, startedAt + budgetMs - now()),
    expired: () => now() >= startedAt + budgetMs,
    elapsed: () => now() - startedAt,
  };
}

/**
 * Corre `work` contra o prazo global. Se o prazo vencer antes, rejeita com
 * provider_timeout recuperável (o trabalho em curso é abandonado; quem chama
 * não usa mais o resultado dele).
 */
export function withDeadline<T>(
  work: Promise<T>,
  deadline: Deadline,
  timers: { setTimeout: typeof setTimeout; clearTimeout: typeof clearTimeout } = globalThis,
): Promise<T> {
  const remaining = deadline.remaining();
  if (remaining <= 0) {
    work.catch(() => undefined);
    return Promise.reject(deadlineExceededFailure());
  }
  return new Promise<T>((resolve, reject) => {
    const timer = timers.setTimeout(() => reject(deadlineExceededFailure()), remaining);
    work.then(
      (value) => {
        timers.clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        timers.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export interface ProviderCallOptions {
  provider: string;
  deadline: Deadline;
  /** Uma tentativa HTTP; deve respeitar o AbortSignal recebido. */
  attempt: (signal: AbortSignal) => Promise<Response>;
  /** Lê e valida a resposta 2xx, devolvendo o texto JSON do resultado. */
  parse: (response: Response) => Promise<string>;
  sleep?: (ms: number) => Promise<void>;
  createTimeoutSignal?: (ms: number) => AbortSignal;
  maxAttempts?: number;
  attemptTimeoutMs?: number;
  onRetry?: (reason: LaudoIaErrorCode) => void;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Até `maxAttempts` tentativas ao provedor, todas dentro do prazo global.
 * Recuperáveis (timeout por tentativa, falha de rede, 429, 5xx) geram nova
 * tentativa com backoff exponencial SE couber no prazo; terminais (4xx,
 * resposta inválida, truncada) encerram na hora. Esgotado o prazo, a falha é
 * provider_timeout recuperável — o handler devolve a reserva como
 * retryable_error, e a próxima requisição do usuário reaproveita o claim (D1).
 */
export async function callProviderWithRetries(options: ProviderCallOptions): Promise<string> {
  const sleep = options.sleep ?? defaultSleep;
  const createTimeoutSignal = options.createTimeoutSignal ?? ((ms: number) => AbortSignal.timeout(ms));
  const maxAttempts = options.maxAttempts ?? PROVIDER_MAX_ATTEMPTS;
  const attemptTimeoutMs = options.attemptTimeoutMs ?? PROVIDER_ATTEMPT_TIMEOUT_MS;
  const { deadline, provider } = options;
  let lastFailure: ProviderFailure | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (attempt > 0) {
      const backoffMs = PROVIDER_BACKOFF_BASE_MS * Math.pow(2, attempt - 1);
      if (deadline.remaining() < backoffMs + PROVIDER_MIN_ATTEMPT_MS) break;
      options.onRetry?.(lastFailure?.errorCode ?? "provider_unavailable");
      await sleep(backoffMs);
    }

    const remaining = deadline.remaining();
    if (remaining < PROVIDER_MIN_ATTEMPT_MS) break;
    const signal = createTimeoutSignal(Math.min(attemptTimeoutMs, remaining));

    let response: Response;
    try {
      response = await options.attempt(signal);
    } catch (error) {
      lastFailure = isTimeoutError(error)
        ? new ProviderFailure(`${provider}: tempo limite excedido.`, "provider_timeout", true)
        : new ProviderFailure(`${provider}: falha de rede.`, "provider_unavailable", true);
      continue;
    }

    if (response.status === 429 || response.status >= 500) {
      await response.body?.cancel().catch(() => undefined);
      lastFailure = providerStatusFailure(provider, response.status);
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      throw providerStatusFailure(provider, response.status);
    }

    try {
      return await options.parse(response);
    } catch (error) {
      if (error instanceof ProviderFailure) throw error;
      if (isTimeoutError(error)) {
        // O corpo parou de chegar dentro do tempo da tentativa.
        lastFailure = new ProviderFailure(`${provider}: tempo limite excedido.`, "provider_timeout", true);
        continue;
      }
      const message = error instanceof Error ? error.message : "Resposta da IA fora do formato esperado.";
      throw new ProviderFailure(
        message,
        message.includes("limite") ? "result_too_large" : "invalid_provider_response",
        false,
      );
    }
  }

  if (deadline.expired() || deadline.remaining() < PROVIDER_MIN_ATTEMPT_MS) {
    throw deadlineExceededFailure();
  }
  throw lastFailure ?? deadlineExceededFailure();
}

/**
 * D6: resposta encerrada por limite de tokens é TERMINAL (retryable=false),
 * com o código da allowlist `result_too_large`. Com temperature 0, o mesmo
 * PDF e a mesma configuração, repetir a chamada tende a truncar de novo:
 * deixá-la recuperável prenderia a reserva por até 3 tentativas pagas sem
 * chance real de sucesso. Terminal devolve a cota na hora; o usuário ainda
 * pode reenviar (claim novo) ou usar a extração gratuita no dispositivo.
 */
export function truncatedResponseFailure(provider: string): ProviderFailure {
  return new ProviderFailure(
    `${provider}: resposta encerrada pelo limite de tokens.`,
    "result_too_large",
    false,
  );
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return isRecord(value) ? value : null;
}

/**
 * AC9: lê TODAS as partes de texto do primeiro candidato do Gemini (o
 * provedor pode dividir o JSON em várias partes) e só aceita término normal.
 * Partes marcadas como raciocínio (`thought: true`) são ignoradas.
 */
export function extractGeminiOutputText(data: unknown): string {
  const envelope = asRecord(data);
  if (!envelope) {
    throw new ProviderFailure("Resposta da IA fora do formato esperado.", "invalid_provider_response", false);
  }

  const promptFeedback = asRecord(envelope.promptFeedback);
  if (promptFeedback && typeof promptFeedback.blockReason === "string") {
    throw new ProviderFailure("Gemini recusou o conteúdo enviado.", "provider_rejected", false);
  }

  const candidates = Array.isArray(envelope.candidates) ? envelope.candidates : [];
  const candidate = asRecord(candidates[0]);
  if (!candidate) {
    throw new ProviderFailure("Gemini não retornou candidatos na resposta.", "invalid_provider_response", false);
  }

  const finishReason = candidate.finishReason;
  if (finishReason === "MAX_TOKENS") throw truncatedResponseFailure("Gemini");
  if (finishReason !== undefined && finishReason !== null && finishReason !== "STOP") {
    throw new ProviderFailure("Gemini encerrou a resposta sem concluí-la.", "invalid_provider_response", false);
  }

  const content = asRecord(candidate.content);
  const parts = content && Array.isArray(content.parts) ? content.parts : [];
  const texts: string[] = [];
  for (const rawPart of parts) {
    const part = asRecord(rawPart);
    if (!part || part.thought === true) continue;
    if (typeof part.text === "string") texts.push(part.text);
  }
  const text = texts.join("");
  if (!text.trim()) {
    throw new ProviderFailure("Gemini não retornou conteúdo na resposta.", "invalid_provider_response", false);
  }
  return text;
}

/**
 * AC9 para o fallback OpenAI (Responses API): `status: "incomplete"` com
 * `incomplete_details.reason = "max_output_tokens"` é truncamento (terminal,
 * D6); qualquer status diferente de `completed` é recusado; o texto é a
 * concatenação de todos os blocos `output_text` de todas as mensagens.
 */
export function extractOpenAIOutputText(data: unknown): string {
  const envelope = asRecord(data);
  if (!envelope) {
    throw new ProviderFailure("OpenAI não retornou dados estruturados.", "invalid_provider_response", false);
  }

  const status = envelope.status;
  if (status === "incomplete") {
    const details = asRecord(envelope.incomplete_details);
    if (details?.reason === "max_output_tokens") throw truncatedResponseFailure("OpenAI");
    if (details?.reason === "content_filter") {
      throw new ProviderFailure("OpenAI recusou o conteúdo enviado.", "provider_rejected", false);
    }
    throw new ProviderFailure("OpenAI encerrou a resposta sem concluí-la.", "invalid_provider_response", false);
  }
  if (status !== undefined && status !== "completed") {
    throw new ProviderFailure("OpenAI encerrou a resposta sem concluí-la.", "invalid_provider_response", false);
  }

  const texts: string[] = [];
  const output = Array.isArray(envelope.output) ? envelope.output : [];
  for (const rawItem of output) {
    const item = asRecord(rawItem);
    const contents = item && Array.isArray(item.content) ? item.content : [];
    for (const rawContent of contents) {
      const contentItem = asRecord(rawContent);
      if (!contentItem) continue;
      if (contentItem.type === "refusal") {
        throw new ProviderFailure("OpenAI recusou o conteúdo enviado.", "provider_rejected", false);
      }
      if ((contentItem.type === "output_text" || contentItem.type === "text") && typeof contentItem.text === "string") {
        texts.push(contentItem.text);
      }
    }
  }
  if (texts.length === 0 && typeof envelope.output_text === "string") {
    texts.push(envelope.output_text);
  }
  const text = texts.join("");
  if (!text.trim()) {
    throw new ProviderFailure("OpenAI não retornou dados estruturados.", "invalid_provider_response", false);
  }
  return text;
}

/** Decide se ainda dá para finalizar com segurança (D2). */
export function canFinalizeWithinLease(deadline: Deadline): boolean {
  return deadline.elapsed() < FINALIZE_CUTOFF_MS;
}

export type ClaimDispositionPlan =
  | { proceed: true }
  | {
    proceed: false;
    code: "processing" | "already_completed" | "awaiting_review" | "attempts_exhausted" | "terminal" | "unexpected";
    error: string;
    retryable: boolean;
    reviewRequired?: true;
  };

/**
 * Traduz a disposição de claim_laudo_ia (contrato ITER-002) em "seguir" ou
 * resposta pública. `processing` pode vir com claim_id nulo: não depende de
 * nenhum campo do claim.
 */
export function planClaimDisposition(disposition: unknown): ClaimDispositionPlan {
  switch (disposition) {
    case "claimed":
    case "reclaimed":
      return { proceed: true };
    case "processing":
      return {
        proceed: false,
        code: "processing",
        error: "Este laudo já está em processamento. Aguarde alguns minutos e tente novamente.",
        retryable: true,
      };
    case "already_completed":
      return {
        proceed: false,
        code: "already_completed",
        error: "Este laudo já foi processado anteriormente.",
        retryable: false,
      };
    case "awaiting_review":
      return {
        proceed: false,
        code: "awaiting_review",
        error: "A IA já leu este laudo. Os valores aguardam a sua revisão antes de entrar na evolução.",
        retryable: false,
        reviewRequired: true,
      };
    case "attempts_exhausted":
      return {
        proceed: false,
        code: "attempts_exhausted",
        error: "Este laudo atingiu o limite de tentativas desta reserva e a cota foi devolvida. Tente novamente mais tarde ou use a extração gratuita.",
        retryable: true,
      };
    case "terminal":
      return {
        proceed: false,
        code: "terminal",
        error: "Esta solicitação de análise já foi encerrada. Tente novamente.",
        retryable: true,
      };
    default:
      return {
        proceed: false,
        code: "unexpected",
        error: "Não foi possível processar o laudo agora. Tente novamente.",
        retryable: true,
      };
  }
}

// ── ITER-002.1: desfecho da cota confirmado pelo banco (Q-02) ──────────────

/**
 * Desfecho da cota depois de uma falha com claim ativo (D3 da ITER-002.1):
 * - `kept`: o banco confirmou que a reserva foi mantida (retryable_reserved,
 *   already_retryable) — a próxima tentativa do mesmo ator reaproveita.
 * - `returned`: o banco confirmou a devolução (refunded, already_refunded).
 * - `unconfirmed`: nada foi confirmado (erro de RPC, exceção, resposta vazia
 *   ou disposição inesperada). A tela não pode afirmar nada sobre a cota.
 */
export type QuotaOutcome = "kept" | "returned" | "unconfirmed";

/** Códigos que podem aparecer no log `event=refund_failed` (allowlist fechada). */
export const REFUND_FAILURE_LOG_CODES = [
  "claim_not_found",
  "service_role_required",
  "invalid_request",
  "stale_or_invalid_claim",
  "invalid_claim_state",
  "laudo_not_found",
  "idempotency_conflict",
  "unexpected_disposition",
  "empty_response",
  "rpc_exception",
  "unknown",
] as const;
export type RefundFailureLogCode = typeof REFUND_FAILURE_LOG_CODES[number];

export interface RefundLaudoIaArgs {
  p_clinic_id: string;
  p_actor_user_id: string;
  p_laudo_id: string;
  p_claim_id: string;
  p_claim_token: string | null;
  p_idempotency_key: string;
  p_retryable: boolean;
  p_error_code: LaudoIaErrorCode;
}

export interface RefundRpcResult {
  data: unknown;
  error: { message?: string | null; code?: string | null } | null;
}

export interface ConfirmRefundDeps {
  /** Chama `refund_laudo_ia` (no index.ts: `supabase.rpc("refund_laudo_ia", args)`). */
  callRefund: (args: RefundLaudoIaArgs) => PromiseLike<RefundRpcResult>;
  /** Recebe só um código da allowlist; nunca mensagem crua nem ids. */
  logRefundFailure: (code: RefundFailureLogCode) => void;
}

export interface ConfirmedRefund {
  outcome: QuotaOutcome;
  /** Disposição devolvida pelo banco, quando reconhecida. */
  disposition: "retryable_reserved" | "already_retryable" | "refunded" | "already_refunded" | null;
}

const KEPT_DISPOSITIONS = new Set(["retryable_reserved", "already_retryable"]);
const RETURNED_DISPOSITIONS = new Set(["refunded", "already_refunded"]);

function refundErrorLogCode(message: unknown): RefundFailureLogCode {
  if (typeof message !== "string") return "unknown";
  const trimmed = message.trim();
  return (REFUND_FAILURE_LOG_CODES as readonly string[]).includes(trimmed)
    && trimmed !== "unexpected_disposition"
    && trimmed !== "empty_response"
    && trimmed !== "rpc_exception"
    ? trimmed as RefundFailureLogCode
    : "unknown";
}

/**
 * AC1/AC2 (ITER-002.1): executa `refund_laudo_ia` e decide o desfecho da cota
 * PELA DISPOSIÇÃO devolvida pelo banco — não pelo `p_retryable` enviado.
 * Com `p_retryable = true`, `refunded` é a 3ª tentativa (o banco libera a
 * reserva). Disposição de "mantida" em pedido terminal é incoerente e conta
 * como não confirmada. Qualquer desfecho não confirmado registra
 * `event=refund_failed` com um código da allowlist.
 */
export async function confirmRefund(
  deps: ConfirmRefundDeps,
  args: RefundLaudoIaArgs,
): Promise<ConfirmedRefund> {
  let result: RefundRpcResult;
  try {
    result = await deps.callRefund(args);
  } catch {
    deps.logRefundFailure("rpc_exception");
    return { outcome: "unconfirmed", disposition: null };
  }

  if (result?.error) {
    deps.logRefundFailure(refundErrorLogCode(result.error.message));
    return { outcome: "unconfirmed", disposition: null };
  }

  const rows = Array.isArray(result?.data) ? result.data : [];
  const row = rows[0];
  const disposition = isRecord(row) ? row.disposition : undefined;
  if (disposition === undefined) {
    deps.logRefundFailure("empty_response");
    return { outcome: "unconfirmed", disposition: null };
  }

  if (typeof disposition === "string" && KEPT_DISPOSITIONS.has(disposition) && args.p_retryable) {
    return { outcome: "kept", disposition: disposition as ConfirmedRefund["disposition"] };
  }
  if (typeof disposition === "string" && RETURNED_DISPOSITIONS.has(disposition)) {
    return { outcome: "returned", disposition: disposition as ConfirmedRefund["disposition"] };
  }

  deps.logRefundFailure("unexpected_disposition");
  return { outcome: "unconfirmed", disposition: null };
}

function failureCause(code: LaudoIaErrorCode): string {
  switch (code) {
    case "provider_rate_limited":
    case "provider_unavailable":
      return "Serviço de IA temporariamente indisponível.";
    case "provider_timeout":
      return "O processamento demorou demais.";
    case "provider_rejected":
      return "O serviço de IA recusou este laudo.";
    case "result_too_large":
      return "A resposta da IA veio incompleta e foi descartada.";
    case "storage_missing":
      return "Erro ao acessar o arquivo PDF no armazenamento.";
    case "invalid_pdf":
      return "Arquivo PDF inválido ou corrompido.";
    case "invalid_provider_response":
    case "invalid_result_schema":
      return "Não foi possível interpretar a resposta da IA.";
    case "internal_processing_error":
      return "Serviço de IA não configurado. Contate o suporte técnico.";
    default:
      return "Não foi possível processar o laudo agora.";
  }
}

export const QUOTA_KEPT_SENTENCE = "A cota reservada foi mantida; tente novamente.";
export const QUOTA_RETURNED_SENTENCE = "A cota foi devolvida.";
export const QUOTA_UNCONFIRMED_SENTENCE =
  "O status da sua cota será reconciliado automaticamente; você pode tentar novamente pela lista de laudos.";

/**
 * AC3 (ITER-002.1): mensagem pública escolhida pelo DESFECHO CONFIRMADO da
 * cota, não só pela classificação do erro. "Mantida" e "devolvida" só
 * aparecem quando o banco confirmou; `unconfirmed` usa texto neutro.
 */
export function publicFailureMessage(code: LaudoIaErrorCode, quota: QuotaOutcome): string {
  const cause = failureCause(code);
  switch (quota) {
    case "kept":
      return `${cause} ${QUOTA_KEPT_SENTENCE}`;
    case "returned":
      return code === "invalid_pdf"
        ? `${cause} ${QUOTA_RETURNED_SENTENCE} Verifique o arquivo ou use a extração gratuita.`
        : `${cause} ${QUOTA_RETURNED_SENTENCE} Você pode tentar novamente pela lista de laudos ou usar a extração gratuita.`;
    default:
      return `${cause} ${QUOTA_UNCONFIRMED_SENTENCE}`;
  }
}

// ── ITER-002.1 (D1/AC7): nada do laudo antes do claim ─────────────────────

export interface PublicResponse {
  status: 200 | 503;
  body: Record<string, unknown>;
}

/**
 * Corpo ÚNICO de "laudo não encontrado". Usado para laudo inexistente, para
 * laudo sem clínica e para TODA recusa do claim (`laudo_not_found`: sem
 * membership, outra clínica, membro que não é autor nem clinic_admin). Sem
 * `code` nem campo extra: as respostas são idênticas byte a byte.
 */
export const LAUDO_NOT_FOUND_MESSAGE = "Laudo não encontrado. Tente fazer o upload novamente.";
export function laudoNotFoundResponse(): PublicResponse {
  return { status: 200, body: { success: false, error: LAUDO_NOT_FOUND_MESSAGE } };
}

export type PreClaimLogEvent = "missing_clinic_context";

export type PreClaimDecision =
  | { proceed: true; clinicId: string }
  | { proceed: false; response: PublicResponse };

/**
 * Etapa "laudo lido com service role → seguir para o claim ou responder"
 * (D1). Não há mais pré-filtro por `vet_id` nem checagem de path: quem pode
 * acionar a IA é decidido só por `claim_laudo_ia` (autor por vet_id ou
 * created_by, ou clinic_admin), que também confere o path canônico
 * (`path_mismatch`) depois de autorizar. Antes do claim, a única resposta
 * possível é a de laudo inexistente.
 */
export function decidePreClaim(
  lookup: { data: { clinic_id: string | null } | null; error: unknown },
  log: (event: PreClaimLogEvent) => void,
): PreClaimDecision {
  if (lookup.error || !lookup.data) return { proceed: false, response: laudoNotFoundResponse() };
  if (!lookup.data.clinic_id) {
    // Sem id nenhum no log; a resposta é a de laudo inexistente.
    log("missing_clinic_context");
    return { proceed: false, response: laudoNotFoundResponse() };
  }
  return { proceed: true, clinicId: lookup.data.clinic_id };
}

export type ClaimErrorLogEvent = "claim_idempotency_conflict" | "claim_unexpected_failure";

/**
 * Traduz o erro de `claim_laudo_ia` (nenhuma reserva existe; nunca há refund
 * aqui). `laudo_not_found` devolve exatamente `laudoNotFoundResponse()`.
 * `path_mismatch` só chega para ator já autorizado pelo banco.
 */
export function mapClaimRpcError(
  message: string,
  log: (event: ClaimErrorLogEvent) => void,
): PublicResponse {
  if (message.includes("laudo_not_found")) return laudoNotFoundResponse();
  if (message.includes("quota_exhausted") || message.includes("quota_cycle_expired")) {
    return {
      status: 200,
      body: { success: false, code: "quota_exhausted", error: "Limite de análises gratuitas atingido. Aguarde a renovação mensal." },
    };
  }
  if (message.includes("path_mismatch")) {
    return {
      status: 200,
      body: { success: false, code: "file_not_ready", error: "O arquivo salvo não está pronto para análise. Faça o upload novamente." },
    };
  }
  if (message.includes("already_processing")) {
    return {
      status: 200,
      body: { success: false, code: "processing", retryable: true, error: "Este laudo já está em processamento. Aguarde alguns minutos e tente novamente." },
    };
  }
  if (message.includes("idempotency_conflict")) {
    log("claim_idempotency_conflict");
    return {
      status: 200,
      body: { success: false, code: "processing", retryable: true, error: "Não foi possível iniciar o processamento agora. Tente novamente." },
    };
  }
  if (message.includes("claim_conflict")) {
    return { status: 200, body: { success: false, error: "Não foi possível iniciar o processamento agora. Tente novamente." } };
  }
  if (message.includes("service_role_required") || message.includes("quota_not_configured")) {
    return { status: 503, body: { success: false, error: "Não foi possível validar a autorização." } };
  }
  log("claim_unexpected_failure");
  return { status: 200, body: { success: false, error: "Não foi possível processar o laudo agora. Tente novamente." } };
}

// ── ITER-003 (AC19, T-RL-1): contador distribuído com falha FECHADA ─────────

export type DistributedRateLimitDecision =
  | { kind: "allow" }
  | { kind: "limited"; retryAfterSeconds: number }
  | { kind: "unavailable" };

/**
 * Decide o resultado de `consume_clinical_rate_limit('laudo_ai_parse')`.
 * Sem `SUPABASE_ANON_KEY` (não há como chamar o contador como o usuário),
 * erro do RPC ou resposta vazia/malformada → `unavailable`: a função responde
 * 503 antes de ler o corpo, de `claim_laudo_ia` (cota), do download e do
 * provedor de IA. Antes desta story, os três casos seguiam em frente.
 */
export function decideDistributedRateLimit(input: {
  anonKeyPresent: boolean;
  rpcError: unknown;
  rows: unknown;
}): DistributedRateLimitDecision {
  if (!input.anonKeyPresent || input.rpcError) return { kind: "unavailable" };
  const row = Array.isArray(input.rows) ? input.rows[0] : undefined;
  if (!row || typeof row !== "object") return { kind: "unavailable" };
  const { allowed, retry_after_seconds: retryAfter } = row as {
    allowed?: unknown;
    retry_after_seconds?: unknown;
  };
  if (typeof allowed !== "boolean") return { kind: "unavailable" };
  if (allowed) return { kind: "allow" };
  const retryAfterSeconds = typeof retryAfter === "number" && Number.isFinite(retryAfter)
    ? Math.max(1, Math.ceil(retryAfter))
    : 60;
  return { kind: "limited", retryAfterSeconds };
}

export function distributedRateLimitUnavailableResponse(): PublicResponse {
  return {
    status: 503,
    body: { success: false, error: "Serviço temporariamente indisponível. Tente novamente em instantes." },
  };
}
