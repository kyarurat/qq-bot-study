<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { apiRequest } from "../api";
import type { Bot } from "../domain";

const bots = ref<Bot[]>([]);
const errorMessage = ref("");
const activeCount = computed(() => bots.value.filter((bot) => bot.enabled).length);

onMounted(async () => {
  try {
    const response = await apiRequest<{ bots: Bot[] }>("/api/bots");
    bots.value = response.bots;
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "加载失败";
  }
});
</script>

<template>
  <section>
    <header class="page-header">
      <div>
        <p class="eyebrow">DASHBOARD</p>
        <h1>控制台首页</h1>
        <p class="subtitle">集中查看机器人运行状态，并进入不同的功能页面。</p>
      </div>
    </header>

    <div class="overview-grid">
      <article class="overview-card">
        <span class="card-label">机器人数量</span>
        <strong>{{ bots.length }}</strong>
        <p>当前未归档的 QQ 机器人。</p>
      </article>
      <article class="overview-card">
        <span class="card-label">启用状态</span>
        <strong>{{ activeCount }} / {{ bots.length }}</strong>
        <p>已启用并准备接收事件的机器人。</p>
      </article>
      <article class="overview-card action-card">
        <span class="card-label">机器人管理</span>
        <strong>独立配置</strong>
        <p>每个机器人拥有独立凭据、消息和配置覆盖。</p>
        <RouterLink class="text-link" to="/bots">管理机器人 →</RouterLink>
      </article>
    </div>
    <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>
  </section>
</template>
