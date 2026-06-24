<script setup lang="ts">
import { RouterLink } from "vue-router";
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
        <span class="card-label">运行环境</span>
        <strong>本地开发</strong>
        <p>前端和 Node.js 服务均在本机运行。</p>
      </article>
      <article class="overview-card">
        <span class="card-label">QQ 接入</span>
        <strong>待配置</strong>
        <p>后续可以在独立页面中管理平台鉴权。</p>
      </article>
      <article class="overview-card action-card">
        <span class="card-label">消息中心</span>
        <strong>本地演示</strong>
        <p>查看消息记录并模拟收到新消息。</p>
        <RouterLink class="text-link" to="/messages">进入消息中心 →</RouterLink>
      </article>
    </div>
  </section>
</template>
