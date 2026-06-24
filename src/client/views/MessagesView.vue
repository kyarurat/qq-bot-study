<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { apiRequest } from "../api";
import type { Bot, Message } from "../domain";

const route = useRoute();
const botId = computed(() => (typeof route.params.botId === "string" ? route.params.botId : null));
const bot = ref<Bot | null>(null);
const messages = ref<Message[]>([]);
const nextCursor = ref<string | null>(null);
const content = ref("");
const errorMessage = ref("");
const isLoading = ref(false);
const isLoadingMore = ref(false);
const isSending = ref(false);

let initGeneration = 0;

async function loadBot(gen: number): Promise<void> {
  const response = await apiRequest<{ bot: Bot }>(`/api/bots/${botId.value}`);
  if (gen !== initGeneration) return;
  bot.value = response.bot;
}

async function loadMessages(reset = true, gen?: number): Promise<void> {
  if (reset) isLoading.value = true;
  else isLoadingMore.value = true;
  if (reset) errorMessage.value = "";

  try {
    const params = new URLSearchParams({ limit: "50" });
    if (!reset && nextCursor.value) params.set("cursor", nextCursor.value);
    const data = await apiRequest<{ messages: Message[]; nextCursor: string | null }>(
      `/api/bots/${botId.value}/messages?${params}`,
    );
    if (gen !== undefined && gen !== initGeneration) return;
    messages.value = reset ? data.messages : [...messages.value, ...data.messages];
    nextCursor.value = data.nextCursor;
  } catch (error) {
    if (gen !== undefined && gen !== initGeneration) return;
    errorMessage.value = error instanceof Error ? error.message : "加载失败";
  } finally {
    if (reset) isLoading.value = false;
    else isLoadingMore.value = false;
  }
}

async function initialize(): Promise<void> {
  const gen = ++initGeneration;
  bot.value = null;
  messages.value = [];
  nextCursor.value = null;
  errorMessage.value = "";

  try {
    await loadBot(gen);
    if (gen !== initGeneration) return;
    await loadMessages(true, gen);
  } catch (error) {
    if (gen !== initGeneration) return;
    errorMessage.value = error instanceof Error ? error.message : "加载失败";
    isLoading.value = false;
  }
}

async function sendMessage(): Promise<void> {
  isSending.value = true;
  errorMessage.value = "";

  try {
    await apiRequest(`/api/bots/${botId.value}/messages`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content: content.value }),
    });
    content.value = "";
    await loadMessages();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "发送失败";
  } finally {
    isSending.value = false;
  }
}

watch(botId, (id) => { if (id) initialize(); });
onMounted(() => { if (botId.value) initialize(); });
</script>

<template>
  <section>
    <RouterLink class="back-link" to="/bots">← 返回机器人列表</RouterLink>
    <header class="page-header">
      <div>
        <p class="eyebrow">MESSAGES</p>
        <h1>{{ bot?.name ?? "消息中心" }}</h1>
        <p class="subtitle">消息已持久化到 SQLite，并与当前机器人严格隔离。</p>
      </div>
      <span class="status" :class="{ online: bot?.enabled && !bot?.archivedAt }">
        {{ bot?.archivedAt ? "已归档" : bot?.enabled ? "已启用" : "已停用" }}
      </span>
    </header>

    <div class="sub-navigation">
      <RouterLink :to="`/bots/${botId}/messages`">消息</RouterLink>
      <RouterLink :to="`/bots/${botId}/settings`">设置</RouterLink>
    </div>

    <section class="panel" aria-labelledby="message-title">
      <div class="panel-heading">
        <h2 id="message-title">消息记录</h2>
        <button class="secondary" type="button" :disabled="isLoading" @click="loadMessages()">
          {{ isLoading ? "加载中" : "刷新" }}
        </button>
      </div>
      <ol class="message-list" aria-live="polite">
        <li v-for="message in messages" :key="message.id" class="message">
          <p>{{ message.content }}</p>
          <span class="message-meta">
            {{ message.author }} · {{ new Date(message.createdAt).toLocaleString() }}
          </span>
        </li>
      </ol>
      <div v-if="nextCursor" class="load-more">
        <button class="secondary" type="button" :disabled="isLoadingMore" @click="loadMessages(false)">
          {{ isLoadingMore ? "加载中…" : "加载更多" }}
        </button>
      </div>
      <p v-if="!isLoading && !messages.length" class="empty-copy">暂无消息</p>
    </section>

    <form class="composer" @submit.prevent="sendMessage">
      <label for="message-input">模拟收到一条消息</label>
      <div class="input-row">
        <input
          id="message-input"
          v-model="content"
          type="text"
          maxlength="500"
          autocomplete="off"
          placeholder="输入内容……"
          required
          :disabled="Boolean(bot?.archivedAt)"
        />
        <button type="submit" :disabled="isSending || Boolean(bot?.archivedAt)">
          {{ isSending ? "发送中" : "写入" }}
        </button>
      </div>
      <p class="error" role="alert">{{ errorMessage }}</p>
    </form>
  </section>
</template>
