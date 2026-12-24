<script setup lang="ts">
/**
 * MarkdownReport - 年度报告正文渲染
 *
 * 仅消费 parseMarkdown 产出的结构化块，全部使用文本插值，不使用 v-html。
 * 排版面向长文阅读：标题层级清晰、引用带琥珀色竖线、表格可横向滚动、列表有层级缩进。
 */
import { computed } from 'vue'
import { parseMarkdown } from '../utils/markdown'
import MarkdownInline from './MarkdownInline.vue'

const props = defineProps<{ markdown: string }>()

const blocks = computed(() => parseMarkdown(props.markdown))

function headingTag(level: number): string {
  return `h${Math.min(6, Math.max(1, level))}`
}
</script>

<template>
  <article class="md-report">
    <template v-for="(block, index) in blocks" :key="index">
      <component
        :is="headingTag(block.level)"
        v-if="block.type === 'heading'"
        class="md-report__heading"
        :class="`md-report__heading--h${Math.min(block.level, 4)}`"
      >
        <MarkdownInline :segments="block.segments" />
      </component>

      <p v-else-if="block.type === 'paragraph'" class="md-report__p">
        <MarkdownInline :segments="block.segments" />
      </p>

      <blockquote v-else-if="block.type === 'quote'" class="md-report__quote">
        <p v-for="(paragraph, pIndex) in block.paragraphs" :key="pIndex" class="md-report__quote-p">
          <MarkdownInline :segments="paragraph" />
        </p>
      </blockquote>

      <ol v-else-if="block.type === 'list' && block.ordered" class="md-report__list">
        <li
          v-for="(item, itemIndex) in block.items"
          :key="itemIndex"
          class="md-report__li"
          :class="`md-report__li--level-${item.level}`"
        >
          <MarkdownInline :segments="item.segments" />
        </li>
      </ol>

      <ul v-else-if="block.type === 'list'" class="md-report__list is-disc">
        <li
          v-for="(item, itemIndex) in block.items"
          :key="itemIndex"
          class="md-report__li"
          :class="`md-report__li--level-${item.level}`"
        >
          <MarkdownInline :segments="item.segments" />
        </li>
      </ul>

      <div v-else-if="block.type === 'table'" class="md-report__table-wrap">
        <table class="md-report__table">
          <thead>
            <tr>
              <th v-for="(cell, cIndex) in block.headers" :key="cIndex">
                <MarkdownInline :segments="cell" />
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, rIndex) in block.rows" :key="rIndex">
              <td v-for="(cell, cIndex) in row" :key="cIndex">
                <MarkdownInline :segments="cell" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <pre
        v-else-if="block.type === 'code'"
        class="md-report__code"
      ><code>{{ block.content }}</code></pre>

      <hr v-else-if="block.type === 'divider'" class="md-report__divider" />
    </template>
  </article>
</template>

<style scoped lang="scss">
.md-report {
  color: var(--mc-text-primary);
  font-size: 15px;
  line-height: 1.9;
  word-break: break-word;
}

.md-report__heading {
  color: var(--mc-text-primary);
  font-weight: 700;
  line-height: 1.4;
  scroll-margin-top: 24px;
}

.md-report__heading--h1 {
  margin: 0 0 20px;
  font-size: 28px;
  letter-spacing: 0.02em;
}

.md-report__heading--h2 {
  position: relative;
  margin: 36px 0 14px;
  padding-left: 14px;
  font-size: 21px;

  &::before {
    position: absolute;
    top: 0.28em;
    bottom: 0.28em;
    left: 0;
    width: 3px;
    border-radius: 2px;
    background: var(--mc-accent);
    content: '';
  }
}

.md-report__heading--h3 {
  margin: 26px 0 10px;
  font-size: 17px;
  color: var(--mc-primary);
}

.md-report__heading--h4 {
  margin: 20px 0 8px;
  font-size: 15px;
  color: var(--mc-text-primary);
}

.md-report__p {
  margin: 0 0 14px;
  color: var(--mc-text-primary);
}

.md-report__quote {
  margin: 18px 0;
  padding: 12px 16px;
  border-left: 3px solid var(--mc-accent);
  border-radius: 0 $radius-base $radius-base 0;
  background: color-mix(in srgb, var(--mc-accent) 8%, transparent);
}

.md-report__quote-p {
  margin: 0;
  color: var(--mc-text-secondary);
  font-size: 14px;

  & + & {
    margin-top: 6px;
  }
}

.md-report__list {
  margin: 0 0 16px;
  padding-left: 22px;
  color: var(--mc-text-primary);
}

.md-report__list.is-disc {
  list-style: disc;
}

.md-report__li {
  margin: 6px 0;
  padding-left: 2px;

  &::marker {
    color: var(--mc-accent);
  }
}

.md-report__li--level-1 {
  margin-left: 18px;
  font-size: 14px;
  color: var(--mc-text-secondary);
}

.md-report__li--level-2 {
  margin-left: 36px;
  font-size: 14px;
  color: var(--mc-text-secondary);
}

.md-report__table-wrap {
  margin: 18px 0 22px;
  overflow-x: auto;
  border: 1px solid var(--mc-border);
  border-radius: $radius-lg;
}

.md-report__table {
  width: 100%;
  min-width: 360px;
  border-collapse: collapse;
  font-size: 14px;

  th,
  td {
    padding: 10px 14px;
    border-bottom: 1px solid var(--mc-border);
    text-align: left;
    vertical-align: top;
  }

  th {
    background: var(--el-fill-color-light);
    color: var(--mc-text-secondary);
    font-weight: 600;
    white-space: nowrap;
  }

  tbody tr:last-child td {
    border-bottom: 0;
  }

  tbody tr:nth-child(even) td {
    background: color-mix(in srgb, var(--el-fill-color-light) 55%, transparent);
  }
}

.md-report__code {
  margin: 16px 0;
  padding: 14px 16px;
  overflow-x: auto;
  border: 1px solid var(--mc-border);
  border-radius: $radius-lg;
  background: var(--el-fill-color-light);
  color: var(--mc-text-primary);
  font-family: 'JetBrains Mono', 'SFMono-Regular', Consolas, monospace;
  font-size: 13px;
  line-height: 1.7;
}

.md-report__divider {
  margin: 28px 0;
  border: 0;
  border-top: 1px solid var(--mc-border);
}

@media (max-width: 640px) {
  .md-report {
    font-size: 14px;
    line-height: 1.85;
  }

  .md-report__heading--h1 {
    font-size: 23px;
  }

  .md-report__heading--h2 {
    margin-top: 28px;
    font-size: 18px;
  }

  .md-report__heading--h3 {
    font-size: 16px;
  }
}
</style>
