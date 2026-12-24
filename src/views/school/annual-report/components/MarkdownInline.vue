<script setup lang="ts">
import type { InlineSegment } from '../utils/markdown'

defineProps<{ segments: InlineSegment[] }>()
</script>

<template>
  <template v-for="(seg, index) in segments" :key="index">
    <a
      v-if="seg.href"
      class="md-inline__link"
      :class="{ 'md-inline__bold': seg.bold, 'md-inline__italic': seg.italic }"
      :href="seg.href"
      target="_blank"
      rel="noopener noreferrer"
    >
      {{ seg.text }}
    </a>
    <code
      v-else-if="seg.code"
      class="md-inline__code"
      :class="{ 'md-inline__bold': seg.bold, 'md-inline__italic': seg.italic }"
    >
      {{ seg.text }}
    </code>
    <strong
      v-else-if="seg.bold"
      class="md-inline__bold"
      :class="{ 'md-inline__italic': seg.italic }"
    >
      {{ seg.text }}
    </strong>
    <em v-else-if="seg.italic" class="md-inline__italic">{{ seg.text }}</em>
    <span v-else>{{ seg.text }}</span>
  </template>
</template>

<style scoped lang="scss">
.md-inline__bold {
  color: var(--mc-text-primary);
  font-weight: 600;
}

.md-inline__italic {
  font-style: italic;
}

.md-inline__code {
  padding: 1px 5px;
  border: 1px solid var(--mc-border);
  border-radius: $radius-sm;
  background: var(--el-fill-color-light);
  color: var(--mc-text-primary);
  font-family: 'JetBrains Mono', 'SFMono-Regular', Consolas, monospace;
  font-size: 0.9em;
}

.md-inline__link {
  color: var(--mc-primary);
  text-decoration: underline;
  text-underline-offset: 2px;
}
</style>
