<script setup lang="ts">
import { onMounted, reactive, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import { apiRequest } from "../api";
import type { Bot } from "../domain";

const bots = ref<Bot[]>([]);
const showArchived = ref(false);
const isLoading = ref(false);
const isSaving = ref(false);
const errorMessage = ref("");
const editingId = ref<string | null>(null);
const isFormOpen = ref(false);
const form = reactive({ name: "", apiKey: "", secret: "" });

async function loadBots(): Promise<void> {
  isLoading.value = true;
  errorMessage.value = "";
  try {
    const query = showArchived.value ? "?includeArchived=true" : "";
    const response = await apiRequest<{ bots: Bot[] }>(`/api/bots${query}`);
    bots.value = response.bots;
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "加载失败";
  } finally {
    isLoading.value = false;
  }
}

function openCreate(): void {
  editingId.value = null;
  Object.assign(form, { name: "", apiKey: "", secret: "" });
  isFormOpen.value = true;
}

function openEdit(bot: Bot): void {
  editingId.value = bot.id;
  Object.assign(form, { name: bot.name, apiKey: "", secret: "" });
  isFormOpen.value = true;
}

function closeForm(): void {
  isFormOpen.value = false;
  editingId.value = null;
}

async function submitForm(): Promise<void> {
  isSaving.value = true;
  errorMessage.value = "";
  try {
    if (editingId.value) {
      await apiRequest(`/api/bots/${editingId.value}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          ...(form.apiKey ? { apiKey: form.apiKey } : {}),
          ...(form.secret ? { secret: form.secret } : {}),
        }),
      });
    } else {
      await apiRequest("/api/bots", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
    }
    closeForm();
    await loadBots();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "保存失败";
  } finally {
    isSaving.value = false;
  }
}

async function toggleEnabled(bot: Bot): Promise<void> {
  try {
    await apiRequest(`/api/bots/${bot.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ enabled: !bot.enabled }),
    });
    await loadBots();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "操作失败";
  }
}

async function archiveBot(bot: Bot): Promise<void> {
  if (!window.confirm(`确认归档机器人“${bot.name}”？历史消息和设置会保留。`)) return;
  try {
    await apiRequest(`/api/bots/${bot.id}/archive`, { method: "POST" });
    await loadBots();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "归档失败";
  }
}

async function restoreBot(bot: Bot): Promise<void> {
  try {
    await apiRequest(`/api/bots/${bot.id}/restore`, { method: "POST" });
    await loadBots();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "恢复失败";
  }
}

watch(showArchived, loadBots);
onMounted(loadBots);
</script>

<template>
  <section>
    <header class="page-header">
      <div>
        <p class="eyebrow">BOTS</p>
        <h1>机器人管理</h1>
        <p class="subtitle">每个机器人使用独立凭据、消息记录和运行配置。</p>
      </div>
      <button type="button" @click="openCreate">添加机器人</button>
    </header>

    <section v-if="isFormOpen" class="panel bot-editor">
      <div class="panel-heading">
        <h2>{{ editingId ? "编辑机器人" : "添加机器人" }}</h2>
        <button class="secondary" type="button" @click="closeForm">取消</button>
      </div>
      <form class="form-grid" @submit.prevent="submitForm">
        <label>
          名称
          <input v-model="form.name" maxlength="100" required />
        </label>
        <label>
          API Key {{ editingId ? "（留空表示不修改）" : "" }}
          <input v-model="form.apiKey" autocomplete="off" :required="!editingId" />
        </label>
        <label>
          Secret {{ editingId ? "（留空表示不修改）" : "" }}
          <input
            v-model="form.secret"
            type="password"
            autocomplete="new-password"
            :required="!editingId"
          />
        </label>
        <button type="submit" :disabled="isSaving">
          {{ isSaving ? "保存中…" : "保存" }}
        </button>
      </form>
    </section>

    <div class="list-toolbar">
      <label class="checkbox-label">
        <input v-model="showArchived" type="checkbox" />
        显示已归档机器人
      </label>
      <span>{{ isLoading ? "加载中…" : `共 ${bots.length} 个` }}</span>
    </div>

    <div v-if="bots.length" class="bot-list">
      <article v-for="bot in bots" :key="bot.id" class="bot-card" :class="{ archived: bot.archivedAt }">
        <div>
          <div class="bot-title-row">
            <h2>{{ bot.name }}</h2>
            <span v-if="bot.archivedAt" class="status">已归档</span>
            <span v-else class="status" :class="{ online: bot.enabled }">
              {{ bot.enabled ? "已启用" : "已停用" }}
            </span>
          </div>
          <p class="subtitle bot-id">{{ bot.id }}</p>
        </div>
        <div class="bot-actions">
          <template v-if="!bot.archivedAt">
            <RouterLink class="secondary action-link" :to="`/bots/${bot.id}/messages`">消息</RouterLink>
            <RouterLink class="secondary action-link" :to="`/bots/${bot.id}/settings`">设置</RouterLink>
            <button class="secondary" type="button" @click="openEdit(bot)">编辑</button>
            <button class="secondary" type="button" @click="toggleEnabled(bot)">
              {{ bot.enabled ? "停用" : "启用" }}
            </button>
            <button class="danger-button" type="button" @click="archiveBot(bot)">归档</button>
          </template>
          <button v-else type="button" @click="restoreBot(bot)">恢复</button>
        </div>
      </article>
    </div>
    <section v-else-if="!isLoading" class="empty-state">
      <h2>还没有机器人</h2>
      <p>添加第一个机器人后，即可分别管理消息和设置。</p>
      <button type="button" @click="openCreate">添加机器人</button>
    </section>
    <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>
  </section>
</template>
