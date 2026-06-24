import { createRouter, createWebHistory } from "vue-router";
import { loadSession } from "../auth";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/",
      redirect: { name: "home" },
    },
    {
      path: "/home",
      name: "home",
      component: () => import("../views/DashboardView.vue"),
      meta: { title: "首页", requiresAuth: true },
    },
    {
      path: "/bots",
      name: "bots",
      component: () => import("../views/BotsView.vue"),
      meta: { title: "机器人", requiresAuth: true },
    },
    {
      path: "/bots/:botId/messages",
      name: "bot-messages",
      component: () => import("../views/MessagesView.vue"),
      meta: { title: "消息", requiresAuth: true },
    },
    {
      path: "/bots/:botId/settings",
      name: "bot-settings",
      component: () => import("../views/SettingsView.vue"),
      meta: { title: "机器人设置", requiresAuth: true },
    },
    {
      path: "/settings",
      name: "settings",
      component: () => import("../views/SettingsView.vue"),
      meta: { title: "全局设置", requiresAuth: true },
    },
    {
      path: "/messages",
      redirect: { name: "bots" },
    },
    {
      path: "/login",
      name: "login",
      component: () => import("../views/LoginView.vue"),
      meta: { title: "登录", publicLayout: true },
    },
    {
      path: "/:pathMatch(.*)*",
      name: "not-found",
      component: () => import("../views/NotFoundView.vue"),
      meta: { title: "页面不存在", requiresAuth: true },
    },
  ],
  scrollBehavior: () => ({ top: 0 }),
});

router.beforeEach(async (to) => {
  try {
    const user = await loadSession();

    if (to.meta.requiresAuth && !user) {
      return { name: "login", query: { redirect: to.fullPath } };
    }

    if (to.name === "login" && user) {
      return { name: "home" };
    }
  } catch {
    if (to.name !== "login") {
      return { name: "login" };
    }
  }

  return true;
});

router.afterEach((to) => {
  const title = typeof to.meta.title === "string" ? to.meta.title : "控制台";
  document.title = `${title} · QQ Bot`;
});

export default router;
