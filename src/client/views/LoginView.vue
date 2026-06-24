<script setup lang="ts">
import { ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { login } from "../auth";

const route = useRoute();
const router = useRouter();
const username = ref("admin");
const password = ref("");
const errorMessage = ref("");
const isSubmitting = ref(false);

async function handleSubmit(): Promise<void> {
  isSubmitting.value = true;
  errorMessage.value = "";

  try {
    await login(username.value, password.value);
    const redirect = typeof route.query.redirect === "string" ? route.query.redirect : "/home";
    await router.replace(redirect);
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "登录失败";
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <main class="login-page">
    <section class="login-card">
      <div class="login-brand">
        <span class="brand-mark">Q</span>
        <span>QQ Bot</span>
      </div>
      <p class="eyebrow">ADMIN CONSOLE</p>
      <h1>管理员登录</h1>
      <p class="subtitle">登录后才能查看消息和修改机器人配置。</p>

      <form class="login-form" @submit.prevent="handleSubmit">
        <label for="username">用户名</label>
        <input
          id="username"
          v-model="username"
          name="username"
          type="text"
          autocomplete="username"
          maxlength="64"
          required
        />

        <label for="password">密码</label>
        <input
          id="password"
          v-model="password"
          name="password"
          type="password"
          autocomplete="current-password"
          maxlength="256"
          required
        />

        <button type="submit" :disabled="isSubmitting">
          {{ isSubmitting ? "登录中…" : "登录" }}
        </button>
        <p class="error" role="alert">{{ errorMessage }}</p>
      </form>
    </section>
  </main>
</template>
