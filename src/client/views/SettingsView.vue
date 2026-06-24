<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { apiRequest } from "../api";
import type { Bot, ResolvedConfig } from "../domain";

const route = useRoute();
const botId = computed(() =>
  typeof route.params.botId === "string" ? route.params.botId : null,
);
const bot = ref<Bot | null>(null);
const config = ref<ResolvedConfig[]>([]);
const drafts = reactive<Record<string, string | boolean>>({});
const errorMessage = ref("");
const isLoading = ref(false);
const savingKey = ref<string | null>(null);

function displayValue(item: ResolvedConfig): string | boolean {
  if (item.valueType === "boolean") return Boolean(item.effectiveValue);
  if (item.valueType === "json") return JSON.stringify(item.effectiveValue, null, 2);
  return String(item.effectiveValue ?? "");
}

function initializeDrafts(): void {
  for (const key of Object.keys(drafts)) delete drafts[key];
  for (const item of config.value) drafts[item.key] = displayValue(item);
}

async function loadSettings(): Promise<void> {
  isLoading.value = true;
  errorMessage.value = "";
  try {
    if (botId.value) {
      const [botResponse, configResponse] = await Promise.all([
        apiRequest<{ bot: Bot }>(`/api/bots/${botId.value}`),
        apiRequest<{ config: ResolvedConfig[] }>(`/api/bots/${botId.value}/config`),
      ]);
      bot.value = botResponse.bot;
      config.value = configResponse.config;
    } else {
      bot.value = null;
      const response = await apiRequest<{ config: ResolvedConfig[] }>("/api/config");
      config.value = response.config;
    }
    initializeDrafts();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "加载失败";
  } finally {
    isLoading.value = false;
  }
}

function parseDraft(item: ResolvedConfig): unknown {
  const draft = drafts[item.key];
  if (item.valueType === "boolean") return Boolean(draft);
  if (item.valueType === "number") {
    const value = Number(draft);
    if (!Number.isFinite(value)) throw new Error("请输入有效数字");
    return value;
  }
  if (item.valueType === "json") return JSON.parse(String(draft)) as unknown;
  return String(draft ?? "");
}

function configUrl(key: string): string {
  return botId.value
    ? `/api/bots/${botId.value}/config/${encodeURIComponent(key)}`
    : `/api/config/${encodeURIComponent(key)}`;
}

function canReset(item: ResolvedConfig): boolean {
  return botId.value ? item.source === "bot" : item.source === "global";
}

function setTextDraft(key: string, event: Event): void {
  drafts[key] = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
}

function setBooleanDraft(key: string, event: Event): void {
  drafts[key] = (event.target as HTMLInputElement).checked;
}

async function save(item: ResolvedConfig): Promise<void> {
  savingKey.value = item.key;
  errorMessage.value = "";
  try {
    await apiRequest(configUrl(item.key), {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ value: parseDraft(item) }),
    });
    await loadSettings();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "保存失败";
  } finally {
    savingKey.value = null;
  }
}

async function reset(item: ResolvedConfig): Promise<void> {
  savingKey.value = item.key;
  errorMessage.value = "";
  try {
    await apiRequest(configUrl(item.key), { method: "DELETE" });
    await loadSettings();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "重置失败";
  } finally {
    savingKey.value = null;
  }
}

watch(() => route.params.botId, loadSettings);
onMounted(loadSettings);
</script>

<template>
  <section>
    <RouterLink v-if="botId" class="back-link" to="/bots">← 返回机器人列表</RouterLink>
    <header class="page-header">
      <div>
        <p class="eyebrow">SETTINGS</p>
        <h1>{{ bot ? `${bot.name} 设置` : "全局设置" }}</h1>
        <p class="subtitle">
          {{ bot ? "机器人设置会覆盖全局值和系统默认值。" : "所有机器人共享的配置覆盖值。" }}
        </p>
      </div>
      <span v-if="bot?.archivedAt" class="status">已归档</span>
    </header>

    <div v-if="botId" class="sub-navigation">
      <RouterLink :to="`/bots/${botId}/messages`">消息</RouterLink>
      <RouterLink :to="`/bots/${botId}/settings`">设置</RouterLink>
    </div>

    <div v-if="config.length" class="settings-list">
      <article v-for="item in config" :key="item.key" class="setting-card">
        <div class="setting-heading">
          <div>
            <h2>{{ item.key }}</h2>
            <p>{{ item.description ?? "暂无说明" }}</p>
          </div>
          <span class="source-badge">{{ item.source }}</span>
        </div>

        <label class="setting-input">
          当前值
          <input
            v-if="item.valueType === 'boolean'"
            type="checkbox"
            :checked="Boolean(drafts[item.key])"
            :disabled="Boolean(bot?.archivedAt)"
            @change="setBooleanDraft(item.key, $event)"
          />
          <textarea
            v-else-if="item.valueType === 'json'"
            :value="String(drafts[item.key] ?? '')"
            rows="5"
            :disabled="Boolean(bot?.archivedAt)"
            @input="setTextDraft(item.key, $event)"
          ></textarea>
          <input
            v-else
            :value="String(drafts[item.key] ?? '')"
            :type="item.valueType === 'number' ? 'number' : 'text'"
            :disabled="Boolean(bot?.archivedAt)"
            @input="setTextDraft(item.key, $event)"
          />
        </label>
        <p class="setting-default">系统默认值：{{ JSON.stringify(item.defaultValue) }}</p>
        <div class="setting-actions">
          <button
            type="button"
            :disabled="savingKey === item.key || Boolean(bot?.archivedAt)"
            @click="save(item)"
          >
            保存覆盖值
          </button>
          <button
            class="secondary"
            type="button"
            :disabled="savingKey === item.key || !canReset(item) || Boolean(bot?.archivedAt)"
            @click="reset(item)"
          >
            清除当前覆盖
          </button>
        </div>
      </article>
    </div>

    <section v-else-if="!isLoading" class="empty-state">
      <h2>暂无配置定义</h2>
      <p>以后新增 QQ 功能时，通过数据库迁移添加带默认值的配置定义。</p>
    </section>
    <p v-if="isLoading" class="subtitle">加载中…</p>
    <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>
  </section>
</template>
