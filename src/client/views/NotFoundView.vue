<script setup lang="ts">
import { RouterLink } from "vue-router";
</script>

<template>
  <section class="empty-page">
    <p class="eyebrow">404</p>
    <h1>页面不存在</h1>
    <p class="subtitle">当前地址没有对应的页面。</p>
    <RouterLink class="primary-link" to="/home">返回首页</RouterLink>
  </section>
</template>
