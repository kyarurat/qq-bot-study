<script setup lang="ts">
import { onMounted, ref } from "vue";
import { apiRequest } from "../api";

interface Message {
  id: number;
  author: string;
  content: string;
  createdAt: string;
}

interface MessagesResponse {
  messages: Message[];
}

const messages = ref<Message[]>([]);
const content = ref("");
const errorMessage = ref("");
const isOnline = ref(false);
const isLoading = ref(false);
const isSending = ref(false);

async function loadMessages(): Promise<void> {
  isLoading.value = true;
  errorMessage.value = "";

  try {
    const data = await apiRequest<MessagesResponse>("/api/messages");
    messages.value = data.messages;
    isOnline.value = true;
  } catch (error) {
    isOnline.value = false;
    errorMessage.value = error instanceof Error ? error.message : "加载失败";
  } finally {
    isLoading.value = false;
  }
}

async function sendMessage(): Promise<void> {
  isSending.value = true;
  errorMessage.value = "";

  try {
    await apiRequest("/api/messages", {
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

onMounted(loadMessages);
</script>

<template>
  <section>
    <header class="page-header">
      <div>
        <p class="eyebrow">MESSAGES</p>
        <h1>消息中心</h1>
        <p class="subtitle">当前为本地消息演示，后续可替换为 QQ 消息事件。</p>
      </div>
      <span class="status" :class="{ online: isOnline }">
        {{ isOnline ? "服务在线" : "连接失败" }}
      </span>
    </header>

    <section class="panel" aria-labelledby="message-title">
      <div class="panel-heading">
        <h2 id="message-title">消息记录</h2>
        <button class="secondary" type="button" :disabled="isLoading" @click="loadMessages">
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
        />
        <button type="submit" :disabled="isSending">
          {{ isSending ? "发送中" : "发送" }}
        </button>
      </div>
      <p class="error" role="alert">{{ errorMessage }}</p>
    </form>
  </section>
</template>
