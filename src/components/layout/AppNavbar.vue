<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import {
  isLoggedIn,
  isSessionChecked,
  isSuperuser,
  userEmail,
  username
} from "@/scripts/authentication/authState";
import { logout, restoreSession } from "@/scripts/authentication/user";
import { AdminPaths, AdminRoutes } from "@/constants/admin";
import { SITE_NAME } from "@/constants/site";
import { INTEGRATIONS, TOOLS_LINE } from "@/constants/stops";
import AppIcon from "@/components/ui/AppIcon.vue";
import BrandMark from "@/components/ui/BrandMark.vue";
import NavMenu from "@/components/ui/NavMenu.vue";
import ThemeToggle from "@/components/ui/ThemeToggle.vue";

const route = useRoute();
const isMenuOpen = ref(false);

// The name leads home, so the bar lists only where else there is to go; a planned tool has no
// page yet, so it waits for one before it gets a key here.
const open = (stop: { status: string }) => stop.status === "open";
const tools = TOOLS_LINE.stops.filter((stop) => stop.id !== "home" && open(stop));
const integrations = INTEGRATIONS.filter(open);
/** The account's own pages; the ones under Integrations light that group instead. */
const ACCOUNT_PAGES = [
  { to: "/account", label: "Settings", blurb: "Logins, two-step login and passkeys." },
  { to: "/account/api-keys", label: "API keys", blurb: "Let scripts use the API as you." }
];
const inAccount = computed(() => ACCOUNT_PAGES.some((page) => page.to === route.path));
const inIntegrations = computed(() => integrations.some((stop) => stop.to === route.path));

/**
 * The Admin key's "you are here": the overview is the page it opens, and the pages under it are
 * still the admin area. An unknown path under /admin is the not-found page, so the key stays dark.
 */
const adminCurrent = computed(() => {
  if (route.matched[0]?.path !== AdminPaths.overview) return undefined;
  // By name, so `/admin/` (the same page) counts as the overview too.
  return route.name === AdminRoutes.overview ? "page" : "true";
});

const closeMenu = () => {
  isMenuOpen.value = false;
};

const handleLogout = async () => {
  await logout();
  closeMenu();
};

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape" && isMenuOpen.value) closeMenu();
};

onMounted(() => {
  restoreSession();
  window.addEventListener("keydown", onKeydown);
});

onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown));

watch(() => route.fullPath, closeMenu);
</script>

<template>
  <header class="bar">
    <div class="bar__inner">
      <RouterLink to="/" class="bar__brand" :aria-label="`${SITE_NAME}, home`">
        <BrandMark />
        <span class="bar__name">{{ SITE_NAME }}</span>
      </RouterLink>

      <button
        class="bar__toggle"
        type="button"
        :aria-expanded="isMenuOpen"
        aria-controls="site-menu"
        @click="isMenuOpen = !isMenuOpen"
      >
        <AppIcon :name="isMenuOpen ? 'close' : 'menu'" :size="22" />
        <span class="visually-hidden">{{ isMenuOpen ? "Close menu" : "Open menu" }}</span>
      </button>

      <div id="site-menu" class="bar__menu" :class="{ 'bar__menu--open': isMenuOpen }">
        <nav class="bar__tools" aria-label="Tools">
          <RouterLink v-for="stop in tools" :key="stop.id" :to="stop.to" class="bar__link">
            <span class="led bar__led" aria-hidden="true" />{{ stop.label }}
          </RouterLink>
          <NavMenu label="Integrations" :current="inIntegrations">
            <RouterLink v-for="stop in integrations" :key="stop.id" :to="stop.to">
              {{ stop.label }}
              <small>{{ stop.blurb }}</small>
            </RouterLink>
          </NavMenu>
        </nav>

        <div class="bar__account">
          <template v-if="isLoggedIn">
            <RouterLink
              v-if="isSuperuser"
              class="bar__link bar__admin"
              :to="AdminPaths.overview"
              :aria-current="adminCurrent"
            >
              <span class="led bar__led" aria-hidden="true" />Admin
            </RouterLink>
            <NavMenu label="Account" align="end" :current="inAccount">
              <template #label>
                <AppIcon name="user" :size="16" />
                <span class="visually-hidden">Account: </span>
                <span class="bar__user" :title="userEmail">{{ username || userEmail }}</span>
              </template>
              <RouterLink v-for="page in ACCOUNT_PAGES" :key="page.to" :to="page.to">
                {{ page.label }}
                <small>{{ page.blurb }}</small>
              </RouterLink>
              <hr />
              <button type="button" @click="handleLogout">Log out</button>
            </NavMenu>
          </template>
          <template v-else-if="isSessionChecked">
            <RouterLink class="bar__link" to="/login">Log in</RouterLink>
            <RouterLink class="bar__link bar__link--key" to="/register">Register</RouterLink>
          </template>
          <ThemeToggle />
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.bar {
  position: sticky;
  top: 0;
  z-index: 50;
  background: var(--c-chrome);
  color: var(--c-on-chrome);
  box-shadow:
    0 1px 0 oklch(0 0 0 / 0.3),
    0 0.5rem 1.25rem -0.75rem var(--c-cast);
}

.bar__inner {
  display: flex;
  align-items: center;
  gap: var(--sp-5);
  max-width: var(--page-max);
  min-height: var(--nav-h);
  margin: 0 auto;
  padding: 0 var(--page-gutter);
}

.bar__brand {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
  /* On a phone with a very large font the name gives way, so the bar never outgrows the window. */
  min-width: 0;
  color: var(--c-on-chrome);
  text-decoration: none;
}

.bar__name {
  overflow: hidden;
  font-size: var(--fs-md);
  font-stretch: 122%;
  font-weight: 800;
  letter-spacing: -0.015em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bar :focus-visible {
  outline-color: var(--c-led);
}

.bar__toggle {
  display: none;
  flex: none;
  margin-left: auto;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  padding: 0;
  border: var(--edge) solid var(--c-chrome-edge);
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--c-on-chrome);
  cursor: pointer;
}

.bar__menu {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-4);
  min-width: 0;
}

.bar__tools,
.bar__account {
  display: flex;
  align-items: center;
  gap: var(--sp-1);
}

.bar__account {
  flex: none;
  gap: var(--sp-2);
}

/* A key on the bar. The current page's is raised, with its LED lit. */
.bar__link {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
  min-height: 2.125rem;
  padding: 0 var(--sp-3);
  border-radius: var(--radius-sm);
  color: var(--c-on-chrome-soft);
  font-weight: 560;
  text-decoration: none;
  white-space: nowrap;
  transition:
    background-color var(--dur-quick) ease,
    color var(--dur-quick) ease;
}

a.bar__link:hover {
  background: var(--c-chrome-raised);
  color: var(--c-on-chrome);
}

.bar__link[aria-current] {
  background: var(--c-chrome-raised);
  box-shadow:
    inset 0 1px 0 oklch(1 0 0 / 0.1),
    0 1px 2px oklch(0 0 0 / 0.35);
  color: var(--c-on-chrome);
}

/* The ring keeps its width when lit and fades to transparent over the lime, which paints under it. */
.bar__led {
  border: var(--led-edge) solid var(--c-on-chrome-soft);
  background: transparent;
  box-shadow: none;
  transition:
    background-color var(--dur-base) ease,
    border-color var(--dur-base) ease;
}

.bar__link[aria-current] .bar__led {
  border-color: transparent;
  background: var(--c-led);
}

/* Forced colours paint the transparent border over the fill, so the lit LED keeps its own dot. */
@media (forced-colors: active) {
  .bar__link[aria-current] .bar__led {
    forced-color-adjust: none;
    border-color: CanvasText;
    background: CanvasText;
  }
}

/* Register: the bar's one key, light on the chrome. */
.bar__link--key,
a.bar__link--key:hover {
  background: var(--c-on-chrome);
  color: var(--c-chrome);
}

.bar__user {
  max-width: 10rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 60rem) {
  .bar__toggle {
    display: grid;
  }

  .bar__menu {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    flex-direction: column;
    align-items: stretch;
    gap: var(--sp-4);
    max-height: calc(100dvh - var(--nav-h));
    padding: var(--sp-3) var(--page-gutter) var(--sp-5);
    overflow-y: auto;
    background: var(--c-chrome);
    box-shadow: 0 1rem 1.5rem -1rem var(--c-cast);
    clip-path: inset(0 0 100% 0);
    visibility: hidden;
    transition:
      clip-path var(--dur-base) var(--ease-out),
      visibility 0s linear var(--dur-base);
  }

  .bar__menu--open {
    clip-path: inset(0 0 -2rem 0);
    visibility: visible;
    transition-delay: 0s;
  }

  .bar__tools,
  .bar__account {
    flex-direction: column;
    align-items: stretch;
  }

  .bar__account {
    padding-top: var(--sp-4);
    border-top: var(--edge) solid var(--c-chrome-edge);
  }

  .bar__link {
    min-height: 2.75rem;
  }

  .bar__user {
    max-width: none;
  }
}
</style>
