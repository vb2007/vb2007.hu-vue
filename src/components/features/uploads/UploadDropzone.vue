<script setup lang="ts">
import { ref, useTemplateRef } from "vue";
import { isSuperuser } from "@/scripts/authentication/authState";
import type { UploadVisibility } from "@/types/api/uploads";
import AppIcon from "@/components/ui/AppIcon.vue";
import BaseButton from "@/components/ui/BaseButton.vue";
import SegmentedControl, { type Segment } from "@/components/ui/SegmentedControl.vue";

defineProps<{ accept?: string; hint: string }>();
const emit = defineEmits<{ files: [files: File[], visibility: UploadVisibility] }>();

const visibility = ref<UploadVisibility>("private");
const VISIBILITY_OPTIONS: Segment<UploadVisibility>[] = [
  { value: "private", label: "Private", icon: "lock" },
  { value: "public", label: "Public", icon: "globe" }
];

const picker = useTemplateRef("picker");
const send = (files: FileList | null | undefined) => {
  if (files?.length) emit("files", [...files], visibility.value);
};

const onPicked = () => {
  send(picker.value!.files);
  // Clear it, so picking the same file again still fires `change`.
  picker.value!.value = "";
};

/** Children fire their own enter/leave, so count them to know when the drag really left. */
const depth = ref(0);
const onDragEnter = () => depth.value++;
const onDragLeave = () => (depth.value = Math.max(0, depth.value - 1));
const onDrop = (event: DragEvent) => {
  depth.value = 0;
  send(event.dataTransfer?.files);
};
</script>

<template>
  <div class="dropzone-wrap">
    <SegmentedControl v-model="visibility" legend="New uploads are" :options="VISIBILITY_OPTIONS" />
    <p class="visibility-hint">
      {{
        visibility === "private"
          ? `Only you${isSuperuser ? "" : " and the admin"} get the link. Anyone you share it with can open the file until the link expires.`
          : "Anyone can find and open public files, not just people you share the link with. Make anything you don't want found private."
      }}
    </p>

    <div
      class="dropzone"
      :class="{ 'dropzone--over': depth > 0 }"
      data-testid="dropzone"
      @dragenter.prevent="onDragEnter"
      @dragover.prevent
      @dragleave="onDragLeave"
      @drop.prevent="onDrop"
    >
      <span class="dropzone__stop" aria-hidden="true"><AppIcon name="upload" :size="26" /></span>
      <p class="dropzone__title">{{ depth > 0 ? "Let go to upload" : "Drop files here" }}</p>
      <BaseButton @click="picker!.click()">Choose files</BaseButton>
      <p class="dropzone__hint">{{ hint }}</p>
      <input
        ref="picker"
        class="visually-hidden"
        type="file"
        multiple
        :accept="accept"
        tabindex="-1"
        aria-label="Files to upload"
        @change="onPicked"
      />
    </div>
  </div>
</template>

<style scoped>
.dropzone-wrap {
  display: grid;
  gap: var(--sp-2);
  /* The visibility strip's keys measure this, to give up side padding when it's narrow. */
  container-type: inline-size;
}

.visibility-hint,
.dropzone__hint {
  font-size: var(--fs-sm);
  color: var(--c-ink-soft);
}

.dropzone {
  display: grid;
  justify-items: center;
  gap: var(--sp-3);
  margin-top: var(--sp-3);
  padding: var(--sp-6) var(--sp-5);
  border: 1.5px dashed var(--c-edge);
  border-radius: var(--radius-md);
  background: var(--c-well);
  text-align: center;
  transition:
    background-color var(--dur-quick) ease,
    border-color var(--dur-quick) ease,
    box-shadow var(--dur-base) var(--ease-out);
}

/* The bay's mark: it lifts and lights while a drag is over it. */
.dropzone__stop {
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  border: var(--edge) solid var(--c-edge);
  border-radius: var(--radius-md);
  background: var(--c-panel);
  box-shadow: var(--shadow-key);
  color: var(--c-ink-soft);
  transition:
    transform var(--dur-base) var(--ease-snap),
    background-color var(--dur-quick) ease,
    border-color var(--dur-quick) ease,
    color var(--dur-quick) ease;
}

.dropzone__title {
  font-size: var(--fs-md);
  font-weight: 650;
  line-height: 1.2;
}

.dropzone__hint {
  max-width: 34ch;
  text-wrap: balance;
}

.dropzone--over {
  border-color: var(--c-green);
  border-style: solid;
  background: var(--c-ok-wash);
  box-shadow: var(--ring);
}

.dropzone--over .dropzone__stop {
  transform: translateY(-0.25rem) scale(1.08);
  background: var(--c-green);
  border-color: var(--c-green);
  color: var(--c-on-green);
}
</style>
