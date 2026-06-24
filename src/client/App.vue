<script setup lang="ts">
import { computed } from "vue";
import { RouterLink, RouterView } from "vue-router";
import { useRoute, useRouter } from "vue-router";
import { logout, useAuth } from "./auth";

const route = useRoute();
const router = useRouter();
const { user, isReady } = useAuth();
const usesPublicLayout = computed(() => route.meta.publicLayout === true);

async function handleLogout(): Promise<void> {
  await logout();
  await router.push({ name: "login" });
}
</script>

<template>
  <main v-if="!isReady" class="boot-screen" aria-label="正在确认登录状态">
    <span class="brand-mark">Q</span>
    <span class="boot-spinner" aria-hidden="true"></span>
  </main>

  <RouterView v-else-if="usesPublicLayout" />

  <div v-else-if="user" class="app-shell">
    <aside class="sidebar">
      <RouterLink class="brand" to="/home">
        <span class="brand-mark">Q</span>
        <span>QQ Bot</span>
      </RouterLink>

      <nav class="navigation" aria-label="主导航">
        <RouterLink to="/home">首页</RouterLink>
        <RouterLink to="/bots">机器人</RouterLink>
        <RouterLink to="/settings">全局设置</RouterLink>
      </nav>

      <div class="sidebar-footer">
        <span>{{ user?.username }}</span>
        <button type="button" @click="handleLogout">退出登录</button>
      </div>
    </aside>

    <main class="page-shell">
      <RouterView v-slot="{ Component }">
        <Transition name="page" mode="out-in">
          <component :is="Component" />
        </Transition>
      </RouterView>
    </main>
  </div>
</template>
