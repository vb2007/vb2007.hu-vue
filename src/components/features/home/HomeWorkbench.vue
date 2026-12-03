<script setup lang="ts">
/**
 * Home's one card: the switch in its head picks the tool, and the card becomes it, sized for the
 * job (a link needs a line, a paste needs a page). Each tool keeps what was typed while another is
 * on show.
 */
import { computed, onBeforeUnmount, onMounted, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { isLoggedIn } from "@/scripts/authentication/authState";
import { useUploadUsage } from "@/composables/useUploadUsage";
import PasteComposer from "@/components/features/pastebin/PasteComposer.vue";
import ShortenPanel from "@/components/features/shorten/ShortenPanel.vue";
import UploadComposer from "@/components/features/uploads/UploadComposer.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import SegmentedControl, { type Segment } from "@/components/ui/SegmentedControl.vue";

type Tool = "shorten" | "paste" | "upload";
const TOOLS: (Segment<Tool> & { to: string; mine: string })[] = [
  { value: "shorten", label: "Shorten", icon: "link", to: "/shorten", mine: "Your links" },
  { value: "paste", label: "Paste", icon: "document", to: "/pastebin", mine: "Your pastes" },
  { value: "upload", label: "Upload", icon: "upload", to: "/upload", mine: "Your uploads" }
];

// The tool lives in the address (`/?tool=paste`), so a reload or a bookmark opens the same card.
const route = useRoute();
const router = useRouter();
const tool = computed<Tool>({
  get: () => TOOLS.find((entry) => entry.value === route.query.tool)?.value ?? "shorten",
  set: (value) => void router.replace({ query: value === "shorten" ? {} : { tool: value } })
});
const current = computed(() => TOOLS.find((entry) => entry.value === tool.value)!);

const { usage, load: loadUsage } = useUploadUsage();
// The upload rules are only asked for once the upload card is on show, for a logged-in user.
watch(
  () => isLoggedIn.value && tool.value === "upload",
  (needed) => {
    if (needed) loadUsage();
  },
  { immediate: true }
);

// Files dragged over the page are for the upload card, whichever tool was open.
const onDragenter = (event: DragEvent) => {
  if (isLoggedIn.value && event.dataTransfer?.types.includes("Files")) tool.value = "upload";
};
onMounted(() => window.addEventListener("dragenter", onDragenter));
onBeforeUnmount(() => window.removeEventListener("dragenter", onDragenter));
</script>

<template>
  <div class="bench" :class="`bench--${tool}`">
    <!-- The card's head, outside the tool's own panel: it stays put (and keeps the focus) while the
         panel under it changes. -->
    <div class="bench__head">
      <SegmentedControl
        v-model="tool"
        class="bench__switch"
        legend="Tool"
        hide-legend
        :options="TOOLS"
      />
    </div>
    <Transition name="tool" mode="out-in">
      <KeepAlive>
        <ShortenPanel v-if="tool === 'shorten'" as="h1" title-hidden />
        <PasteComposer v-else-if="tool === 'paste'" as="h1" title-hidden />
        <UploadComposer
          v-else
          as="h1"
          title-hidden
          :usage="usage"
          @uploaded="loadUsage"
          @refused="loadUsage"
        />
      </KeepAlive>
    </Transition>
    <p class="bench__foot">
      <RouterLink v-if="isLoggedIn" class="meta-link" :to="current.to">
        {{ current.mine }} <AppIcon name="arrow" :size="14" />
      </RouterLink>
      <template v-else
        >Opening a shared link, paste or file needs no account; making one does.</template
      >
    </p>
  </div>
</template>

<style scoped>
/* The card is as wide as its tool needs, and travels between the sizes when the tool changes. */
.bench {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  width: 100%;
  max-width: 42rem;
  margin: clamp(0rem, 4vh, 2.5rem) auto 0;
  /* The switch measures this, to give up its icons and some padding on a phone. */
  container-type: inline-size;
  transition: max-width var(--dur-slow) var(--ease-out);
}

.bench--upload {
  max-width: 50rem;
}

.bench--paste {
  max-width: 72rem;
}

/* The label strip every unit has, holding the switch; the tool's panel joins it from below. The
   switch is centred, so it keeps its place while the strip changes width around it. */
.bench__head {
  display: flex;
  justify-content: center;
  padding: var(--sp-3) var(--sp-4);
  border: var(--edge) solid var(--c-hairline);
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  background: var(--c-strip);
  box-shadow: inset 0 1px 0 var(--c-highlight);
}

.bench :deep(.board) {
  border-top: 0;
  border-radius: 0 0 var(--radius-lg) var(--radius-lg);
}

/* A maximised laptop browser (about 640px to 720px tall) has the paste and upload cards at their
   least, so the card takes the room around it: the page's padding (--sp-6, PageSection.vue) and the
   footer's margin (--sp-7, AppFooter.vue) shrink to --sp-4, and the head slims. Above 40rem, half the extra height goes back above the card, so it
   meets the usual gap at 45rem. Every tool, so the switch doesn't jump. */
@media (min-width: 62rem) and (max-height: 45rem) {
  .bench {
    margin-top: calc(var(--sp-4) - var(--sp-6) + max(0rem, 50svh - 20rem));
    margin-bottom: calc(var(--sp-4) - var(--sp-7));
  }

  .bench__head {
    padding-block: var(--sp-2);
  }
}

.bench__switch :deep(.segment__key) {
  min-height: 2.375rem;
  padding-inline: var(--sp-5);
  font-size: var(--fs-base);
}

@container (max-width: 26rem) {
  .bench__switch {
    flex: 1;
  }

  .bench__switch :deep(.segment__key) {
    padding-inline: var(--sp-2);
    font-size: var(--fs-sm);
  }

  .bench__switch :deep(.segment__key svg) {
    display: none;
  }
}

/* Home's controls are a size up: this is the page's whole job. */
.bench :deep(.board__body) {
  gap: var(--sp-5);
}

.bench--shorten :deep(.field__input) {
  min-height: 3.25rem;
  font-size: var(--fs-md);
}

.bench--upload :deep(.dropzone) {
  padding-block: var(--sp-7);
}

/* On a short desktop window the dropzone's padding is what the bar, the card's other parts and the
   footer leave (about 44rem, split over its top and bottom), so the footer stays in view. */
@media (min-width: 62rem) {
  .bench--upload :deep(.dropzone) {
    padding-block: clamp(var(--sp-2), 50svh - 22rem, var(--sp-7));
  }
}

/* A paste gets a page to write in: on a phone most of the screen, on a desktop the height the bar,
   the card's other parts (an error line included) and the footer leave, so the footer stays in
   view. Its 8 rows are the least it gets. `svh`, so a tablet's URL bar doesn't resize it. */
.bench--paste :deep(textarea) {
  min-height: clamp(14rem, 54vh, 40rem);
}

@media (min-width: 62rem) {
  .bench--paste :deep(textarea) {
    min-height: min(100svh - 34.5rem, 40rem);
  }
}

.bench__foot {
  max-width: none;
  margin-top: var(--sp-3);
  padding: 0 var(--sp-1);
  font-size: var(--fs-sm);
  color: var(--c-ink-soft);
}

.bench__foot .meta-link {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-1);
}

.tool-enter-active {
  transition:
    opacity var(--dur-base) var(--ease-out),
    transform var(--dur-base) var(--ease-out);
}

.tool-leave-active {
  transition: opacity 90ms ease;
}

.tool-enter-from {
  opacity: 0;
  transform: translateY(0.375rem) scale(0.992);
}

.tool-leave-to {
  opacity: 0;
}
</style>
