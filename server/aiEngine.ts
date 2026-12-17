import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type pg from 'pg';
import { GoogleGenAI } from '@google/genai';

export type AiProviderChoice = 'auto' | 'gemini' | 'openrouter' | 'openai' | 'groq' | 'custom';

export interface AiRuntimePreference {
  selectedProvider: AiProviderChoice;
  updatedAt: string;
  updatedBy: string;
}

export interface AiUsageRecord {
  id: string;
  createdAt: string;
  usageDate: string;
  provider: string;
  model: string;
  agentName: string;
  routeName: string;
  promptChars: number;
  completionChars: number;
  estimatedTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  status: 'ok' | 'error';
}

export interface ExternalProviderProfile {
  id: Exclude<AiProviderChoice, 'auto' | 'gemini'>;
  providerName: string;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface AiEngineContext {
  pgPool: pg.Pool | null;
  dataDir: string;
  writeManagedFile: (filePath: string, content: string, kvKey?: string, mode?: number) => void;
}

const DEFAULT_PREF: AiRuntimePreference = {
  selectedProvider: 'auto',
  updatedAt: new Date().toISOString(),
  updatedBy: 'system',
};

function isRealSecret(val: string | undefined, placeholders: string[] = []): boolean {
  const clean = (val || '').trim();
  if (!clean) return false;
  return !placeholders.includes(clean);
}

export function getAiPrefPath(dataDir: string): string {
  return path.resolve(dataDir, 'himara-ai-provider.json');
}

export function getAiUsagePath(dataDir: string): string {
  return path.resolve(dataDir, 'himara-ai-usage.json');
}

export function readAiRuntimePreference(ctx: AiEngineContext): AiRuntimePreference {
  const envDefault = (process.env.AI_PROVIDER || 'auto').trim().toLowerCase() as AiProviderChoice;
  const validChoices: AiProviderChoice[] = ['auto', 'gemini', 'openrouter', 'openai', 'groq', 'custom'];
  const fallbackChoice: AiProviderChoice = validChoices.includes(envDefault) ? envDefault : 'auto';
  try {
    const filePath = getAiPrefPath(ctx.dataDir);
    if (!fs.existsSync(filePath)) {
      return { ...DEFAULT_PREF, selectedProvider: fallbackChoice };
    }
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<AiRuntimePreference>;
    const choice = validChoices.includes(parsed.selectedProvider as AiProviderChoice)
      ? (parsed.selectedProvider as AiProviderChoice)
      : fallbackChoice;
    return {
      selectedProvider: choice,
      updatedAt: parsed.updatedAt || DEFAULT_PREF.updatedAt,
      updatedBy: parsed.updatedBy || 'system',
    };
  } catch {
    return { ...DEFAULT_PREF, selectedProvider: fallbackChoice };
  }
}

export function saveAiRuntimePreference(
  ctx: AiEngineContext,
  selectedProvider: AiProviderChoice,
  updatedBy: string
): AiRuntimePreference {
  const next: AiRuntimePreference = {
    selectedProvider,
    updatedAt: new Date().toISOString(),
    updatedBy,
  };
  ctx.writeManagedFile(
    getAiPrefPath(ctx.dataDir),
    JSON.stringify(next, null, 2),
    'himara-ai-provider.json',
    0o600
  );
  return next;
}

export function getConfiguredProvidersMap() {
  const geminiConfigured = isRealSecret(process.env.GEMINI_API_KEY, ['MY_GEMINI_API_KEY']);
  const openrouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const openaiKey = (process.env.OPENAI_API_KEY || '').trim();
  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  const customUrl = (process.env.CUSTOM_LLM_BASE_URL || '').trim();
  const customKey = (process.env.CUSTOM_LLM_API_KEY || '').trim();
  const customModel = (process.env.CUSTOM_LLM_MODEL || '').trim();

  const external: Record<Exclude<AiProviderChoice, 'auto' | 'gemini'>, ExternalProviderProfile | null> = {
    openrouter: isRealSecret(openrouterKey)
      ? {
          id: 'openrouter',
          providerName: 'OpenRouter',
          baseUrl: 'https://openrouter.ai/api/v1',
          apiKey: openrouterKey,
          model: (process.env.OPENROUTER_MODEL || 'google/gemini-2.5-flash').trim(),
        }
      : null,
    openai: isRealSecret(openaiKey)
      ? {
          id: 'openai',
          providerName: 'OpenAI',
          baseUrl: 'https://api.openai.com/v1',
          apiKey: openaiKey,
          model: (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim(),
        }
      : null,
    groq: isRealSecret(groqKey)
      ? {
          id: 'groq',
          providerName: 'Groq',
          baseUrl: 'https://api.groq.com/openai/v1',
          apiKey: groqKey,
          model: (process.env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim(),
        }
      : null,
    custom:
      isRealSecret(customUrl) && isRealSecret(customKey) && isRealSecret(customModel)
        ? {
            id: 'custom',
            providerName: 'Passerelle LLM personnalisée',
            baseUrl: customUrl.replace(/\/$/, ''),
            apiKey: customKey,
            model: customModel,
          }
        : null,
  };

  return { geminiConfigured, external };
}

export function resolveActiveAiBackend(ctx: AiEngineContext): {
  mode: 'gemini' | 'external';
  selectedPreference: AiProviderChoice;
  externalConfig: ExternalProviderProfile | null;
  geminiConfigured: boolean;
} {
  const pref = readAiRuntimePreference(ctx);
  const { geminiConfigured, external } = getConfiguredProvidersMap();

  if (pref.selectedProvider === 'gemini') {
    return {
      mode: 'gemini',
      selectedPreference: pref.selectedProvider,
      externalConfig: null,
      geminiConfigured,
    };
  }
  if (pref.selectedProvider !== 'auto') {
    const picked = external[pref.selectedProvider];
    if (picked) {
      return {
        mode: 'external',
        selectedPreference: pref.selectedProvider,
        externalConfig: picked,
        geminiConfigured,
      };
    }
  }

  if (geminiConfigured) {
    return {
      mode: 'gemini',
      selectedPreference: pref.selectedProvider,
      externalConfig: null,
      geminiConfigured: true,
    };
  }

  const fallbackOrder: Array<Exclude<AiProviderChoice, 'auto' | 'gemini'>> = [
    'openrouter',
    'openai',
    'groq',
    'custom',
  ];
  for (const key of fallbackOrder) {
    if (external[key]) {
      return {
        mode: 'external',
        selectedPreference: pref.selectedProvider,
        externalConfig: external[key],
        geminiConfigured: false,
      };
    }
  }

  return {
    mode: 'gemini',
    selectedPreference: pref.selectedProvider,
    externalConfig: null,
    geminiConfigured: false,
  };
}

function estimateCostUsd(provider: string, model: string, tokens: number): number {
  const lower = `${provider} ${model}`.toLowerCase();
  if (lower.includes('groq') || lower.includes('llama')) {
    return Number(((tokens / 1000) * 0.0006).toFixed(6));
  }
  if (lower.includes('flash-lite') || lower.includes('gpt-4o-mini') || lower.includes('flash')) {
    return Number(((tokens / 1000) * 0.0004).toFixed(6));
  }
  return Number(((tokens / 1000) * 0.0012).toFixed(6));
}

function readLocalUsageRecords(ctx: AiEngineContext): AiUsageRecord[] {
  try {
    const file = getAiUsagePath(ctx.dataDir);
    if (!fs.existsSync(file)) return [];
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(parsed) ? (parsed as AiUsageRecord[]) : [];
  } catch {
    return [];
  }
}

export async function recordAiUsage(
  ctx: AiEngineContext,
  input: {
    provider: string;
    model: string;
    agentName: string;
    routeName: string;
    promptChars: number;
    completionChars: number;
    latencyMs: number;
    status: 'ok' | 'error';
  }
): Promise<void> {
  const estimatedTokens = Math.max(1, Math.ceil((input.promptChars + input.completionChars) / 4));
  const estimatedCostUsd = estimateCostUsd(input.provider, input.model, estimatedTokens);
  const nowIso = new Date().toISOString();
  const usageDate = nowIso.slice(0, 10);
  const rec: AiUsageRecord = {
    id: `AIU-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    createdAt: nowIso,
    usageDate,
    provider: input.provider,
    model: input.model,
    agentName: input.agentName.slice(0, 80),
    routeName: input.routeName.slice(0, 80),
    promptChars: Math.max(0, input.promptChars),
    completionChars: Math.max(0, input.completionChars),
    estimatedTokens,
    estimatedCostUsd,
    latencyMs: Math.max(0, Math.round(input.latencyMs)),
    status: input.status,
  };

  const existing = readLocalUsageRecords(ctx);
  existing.unshift(rec);
  ctx.writeManagedFile(
    getAiUsagePath(ctx.dataDir),
    JSON.stringify(existing.slice(0, 500), null, 2),
    'himara-ai-usage.json',
    0o600
  );

  if (ctx.pgPool) {
    try {
      await ctx.pgPool.query(
        `INSERT INTO ai_usage_ledger
         (id, created_at, usage_date, provider, model, agent_name, route_name, prompt_chars, completion_chars, estimated_tokens, estimated_cost_usd, latency_ms, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [
          rec.id,
          rec.createdAt,
          rec.usageDate,
          rec.provider,
          rec.model,
          rec.agentName,
          rec.routeName,
          rec.promptChars,
          rec.completionChars,
          rec.estimatedTokens,
          rec.estimatedCostUsd,
          rec.latencyMs,
          rec.status,
        ]
      );
    } catch {
      // Ne jamais bloquer une réponse IA si la journalisation SQL rencontre un délai
    }
  }
}

export async function getAiQuotaAndUsageSummary(ctx: AiEngineContext) {
  const dailyLimit = Math.max(20, Number(process.env.AI_DAILY_REQUEST_LIMIT) || 1500);
  const monthlyBudgetUsd = Math.max(1, Number(process.env.AI_MONTHLY_BUDGET_USD) || 50);
  const today = new Date().toISOString().slice(0, 10);
  const monthPrefix = today.slice(0, 7);

  let todayRequests = 0;
  let monthRequests = 0;
  let monthTokens = 0;
  let monthCostUsd = 0;
  let recent: AiUsageRecord[] = [];

  if (ctx.pgPool) {
    try {
      const agg = await ctx.pgPool.query<{
        today_requests: string;
        month_requests: string;
        month_tokens: string;
        month_cost: string;
      }>(
        `SELECT
           COUNT(*) FILTER (WHERE usage_date = CURRENT_DATE)::text AS today_requests,
           COUNT(*) FILTER (WHERE to_char(usage_date, 'YYYY-MM') = $1)::text AS month_requests,
           COALESCE(SUM(estimated_tokens) FILTER (WHERE to_char(usage_date, 'YYYY-MM') = $1), 0)::text AS month_tokens,
           COALESCE(SUM(estimated_cost_usd) FILTER (WHERE to_char(usage_date, 'YYYY-MM') = $1), 0)::text AS month_cost
         FROM ai_usage_ledger`,
        [monthPrefix]
      );
      const row = agg.rows[0];
      if (row) {
        todayRequests = Number(row.today_requests) || 0;
        monthRequests = Number(row.month_requests) || 0;
        monthTokens = Number(row.month_tokens) || 0;
        monthCostUsd = Number(row.month_cost) || 0;
      }
      const list = await ctx.pgPool.query(
        `SELECT id, created_at, usage_date::text, provider, model, agent_name, route_name,
                prompt_chars, completion_chars, estimated_tokens, estimated_cost_usd, latency_ms, status
         FROM ai_usage_ledger ORDER BY created_at DESC LIMIT 20`
      );
      recent = list.rows.map((r) => ({
        id: String(r.id),
        createdAt: new Date(r.created_at).toISOString(),
        usageDate: String(r.usage_date),
        provider: String(r.provider),
        model: String(r.model),
        agentName: String(r.agent_name),
        routeName: String(r.route_name),
        promptChars: Number(r.prompt_chars) || 0,
        completionChars: Number(r.completion_chars) || 0,
        estimatedTokens: Number(r.estimated_tokens) || 0,
        estimatedCostUsd: Number(r.estimated_cost_usd) || 0,
        latencyMs: Number(r.latency_ms) || 0,
        status: r.status === 'error' ? 'error' : 'ok',
      }));
    } catch {
      // Fallback vers journal local JSON
    }
  }

  if (recent.length === 0) {
    const local = readLocalUsageRecords(ctx);
    for (const r of local) {
      if (r.usageDate === today) todayRequests += 1;
      if (r.usageDate.startsWith(monthPrefix)) {
        monthRequests += 1;
        monthTokens += r.estimatedTokens;
        monthCostUsd += r.estimatedCostUsd;
      }
    }
    recent = local.slice(0, 20);
  }

  return {
    dailyLimit,
    todayRequests,
    remainingToday: Math.max(0, dailyLimit - todayRequests),
    monthlyBudgetUsd,
    monthRequests,
    monthTokens,
    monthCostUsd: Number(monthCostUsd.toFixed(4)),
    quotaExceeded: todayRequests >= dailyLimit || monthCostUsd >= monthlyBudgetUsd,
    recent,
  };
}

export async function assertAiQuotaAvailable(ctx: AiEngineContext): Promise<void> {
  const summary = await getAiQuotaAndUsageSummary(ctx);
  if (summary.todayRequests >= summary.dailyLimit) {
    const err = new Error(
      `Quota journalier IA atteint (${summary.todayRequests}/${summary.dailyLimit} requêtes). Ajustez AI_DAILY_REQUEST_LIMIT côté serveur.`
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 429;
    err.code = 'AI_DAILY_QUOTA_EXCEEDED';
    throw err;
  }
  if (summary.monthCostUsd >= summary.monthlyBudgetUsd) {
    const err = new Error(
      `Plafond budgétaire mensuel IA atteint (${summary.monthCostUsd.toFixed(2)} $ / ${summary.monthlyBudgetUsd.toFixed(2)} $).`
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 429;
    err.code = 'AI_MONTHLY_BUDGET_EXCEEDED';
    throw err;
  }
}

export async function runQuickStructuredAiPrompt(
  ctx: AiEngineContext,
  params: {
    agentName: string;
    routeName: string;
    systemInstruction: string;
    userPrompt: string;
  }
): Promise<{ text: string; model: string; provider: string }> {
  await assertAiQuotaAvailable(ctx);
  const startedAt = Date.now();
  const resolved = resolveActiveAiBackend(ctx);

  if (resolved.mode === 'external' && resolved.externalConfig) {
    const cfg = resolved.externalConfig;
    const resp = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
        ...(cfg.id === 'openrouter' ? { 'HTTP-Referer': process.env.APP_URL || 'https://himara-boutique.onrender.com', 'X-Title': 'Himara Boutique' } : {}),
      },
      body: JSON.stringify({
        model: cfg.model,
        messages: [
          { role: 'system', content: params.systemInstruction },
          { role: 'user', content: params.userPrompt },
        ],
        max_tokens: 1200,
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    };
    if (!resp.ok) {
      await recordAiUsage(ctx, {
        provider: cfg.providerName,
        model: cfg.model,
        agentName: params.agentName,
        routeName: params.routeName,
        promptChars: params.userPrompt.length,
        completionChars: 0,
        latencyMs: Date.now() - startedAt,
        status: 'error',
      });
      throw new Error(data?.error?.message || `Erreur ${cfg.providerName} (${resp.status})`);
    }
    const text = (data?.choices?.[0]?.message?.content || '').trim();
    await recordAiUsage(ctx, {
      provider: cfg.providerName,
      model: cfg.model,
      agentName: params.agentName,
      routeName: params.routeName,
      promptChars: params.userPrompt.length,
      completionChars: text.length,
      latencyMs: Date.now() - startedAt,
      status: 'ok',
    });
    return { text, model: cfg.model, provider: cfg.providerName };
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      "Aucun fournisseur IA configuré sur le serveur (GEMINI_API_KEY, OPENROUTER_API_KEY, OPENAI_API_KEY ou GROQ_API_KEY)."
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 503;
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  const ai = new GoogleGenAI({ apiKey });
  const model = 'gemini-3.5-flash-lite';
  const result = await ai.models.generateContent({
    model,
    contents: params.userPrompt,
    config: {
      systemInstruction: params.systemInstruction,
    },
  });
  const text = (result.text ?? '').trim();
  await recordAiUsage(ctx, {
    provider: 'Gemini',
    model,
    agentName: params.agentName,
    routeName: params.routeName,
    promptChars: params.userPrompt.length,
    completionChars: text.length,
    latencyMs: Date.now() - startedAt,
    status: 'ok',
  });
  return { text, model, provider: 'Gemini' };
}

export async function getAiProviderStatusReport(ctx: AiEngineContext) {
  const pref = readAiRuntimePreference(ctx);
  const { geminiConfigured, external } = getConfiguredProvidersMap();
  const active = resolveActiveAiBackend(ctx);
  const quotas = await getAiQuotaAndUsageSummary(ctx);

  return {
    selectedPreference: pref.selectedProvider,
    updatedAt: pref.updatedAt,
    updatedBy: pref.updatedBy,
    activeBackend:
      active.mode === 'external' && active.externalConfig
        ? {
            id: active.externalConfig.id,
            name: active.externalConfig.providerName,
            model: active.externalConfig.model,
          }
        : {
            id: 'gemini',
            name: 'Google Gemini',
            model: 'gemini-4-hydrogen / gemini-3.5-flash-lite',
          },
    providers: [
      { id: 'auto', label: 'Automatique (Gemini prioritaire + bascule OpenRouter/OpenAI/Groq)', configured: geminiConfigured || Object.values(external).some(Boolean) },
      { id: 'gemini', label: 'Google Gemini (@google/genai)', configured: geminiConfigured, model: 'gemini-4-hydrogen' },
      { id: 'openrouter', label: 'OpenRouter (Multi-modèles hors AI Studio)', configured: Boolean(external.openrouter), model: external.openrouter?.model || null },
      { id: 'openai', label: 'OpenAI Portable', configured: Boolean(external.openai), model: external.openai?.model || null },
      { id: 'groq', label: 'Groq LPU Ultra-rapide', configured: Boolean(external.groq), model: external.groq?.model || null },
      { id: 'custom', label: 'Passerelle LLM personnalisée (Ollama/vLLM)', configured: Boolean(external.custom), model: external.custom?.model || null },
    ],
    quotas,
  };
}
