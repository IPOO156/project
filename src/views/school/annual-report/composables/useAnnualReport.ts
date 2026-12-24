import type { AnnualReportDetail, AnnualReportSummary } from '@/shared/api/annual-report'
import { ElMessage, ElMessageBox } from 'element-plus'
import { computed, ref } from 'vue'
import { generateAnnualReport, getAnnualReport, getAnnualReports } from '@/shared/api/annual-report'
import { downloadFromUrl, revokeObjectUrlAfterDelay } from '@/shared/utils/download'

const currentYear = new Date().getFullYear()

/**
 * 年度总结数据编排：只对接文档第十三章年度报告接口。
 * 列表 / 详情 / 生成失败时展示友好错误与重试，不做本地汇总降级。
 */
export function useAnnualReport() {
  const summaries = ref<AnnualReportSummary[]>([])
  const listLoading = ref(true)
  const listError = ref('')
  const selectedYear = ref(currentYear)
  const report = ref<AnnualReportDetail | null>(null)
  const detailLoading = ref(false)
  const detailError = ref('')
  const generating = ref(false)
  const generateError = ref('')
  let detailSeq = 0

  const yearOptions = computed(() => {
    const years = new Set<number>([currentYear, ...summaries.value.map((item) => item.year)])
    return [...years]
      .sort((a, b) => b - a)
      .map((year) => ({
        value: year,
        label: summaries.value.some((item) => item.year === year)
          ? `${year} 年（已生成）`
          : `${year} 年（未生成）`,
      }))
  })

  const hasGeneratedYears = computed(() => summaries.value.length > 0)
  const selectedSummary = computed(
    () => summaries.value.find((item) => item.year === selectedYear.value) ?? null,
  )

  async function loadDetail(year: number) {
    const seq = ++detailSeq
    detailLoading.value = true
    detailError.value = ''
    try {
      const data = await getAnnualReport(year)
      if (seq !== detailSeq) return
      report.value = data
    } catch {
      if (seq !== detailSeq) return
      report.value = null
      detailError.value = '报告内容加载失败，请稍后重试。'
    } finally {
      if (seq === detailSeq) detailLoading.value = false
    }
  }

  async function loadList() {
    listLoading.value = true
    listError.value = ''
    try {
      const data = await getAnnualReports()
      summaries.value = Array.isArray(data) ? data : []
      if (summaries.value.length > 0) {
        if (!summaries.value.some((item) => item.year === selectedYear.value)) {
          selectedYear.value = summaries.value[0].year
        }
        await loadDetail(selectedYear.value)
      } else {
        report.value = null
        selectedYear.value = currentYear
      }
    } catch {
      summaries.value = []
      report.value = null
      listError.value = '年度报告加载失败，请稍后重试'
    } finally {
      listLoading.value = false
    }
  }

  function handleYearChange(year: number) {
    if (year === selectedYear.value) return
    selectedYear.value = year
    generateError.value = ''
    detailError.value = ''
    if (summaries.value.some((item) => item.year === year)) {
      void loadDetail(year)
    } else {
      detailSeq += 1
      detailLoading.value = false
      report.value = null
    }
  }

  async function refreshSummaries() {
    try {
      const list = await getAnnualReports()
      summaries.value = Array.isArray(list) ? list : summaries.value
    } catch {
      // 列表刷新失败不影响当前已展示的报告
    }
  }

  async function handleGenerate(force = false) {
    if (generating.value) return
    if (force) {
      try {
        await ElMessageBox.confirm(
          `将重新汇总 ${selectedYear.value} 年的成长记录并重新撰写正文，可能需要等待片刻。是否继续？`,
          '重新生成报告',
          {
            confirmButtonText: '重新生成',
            cancelButtonText: '取消',
            type: 'warning',
          },
        )
      } catch {
        return
      }
    }

    generating.value = true
    generateError.value = ''
    detailError.value = ''

    try {
      const data = await generateAnnualReport({ year: selectedYear.value, forceRefresh: force })
      report.value = data
      listError.value = ''
      await refreshSummaries()
      ElMessage.success(force ? '年度报告已重新生成' : '年度成长报告已生成')
    } catch {
      generateError.value = '年度报告生成失败，请稍后重试。'
    } finally {
      generating.value = false
    }
  }

  function exportMarkdown() {
    const current = report.value
    if (!current?.markdown) return
    const blob = new Blob([current.markdown], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    downloadFromUrl(url, `${current.year}-年度成长总结报告.md`)
    revokeObjectUrlAfterDelay(url)
    ElMessage.success('已开始下载 Markdown 文件')
  }

  return {
    summaries,
    listLoading,
    listError,
    selectedYear,
    report,
    detailLoading,
    detailError,
    generating,
    generateError,
    yearOptions,
    hasGeneratedYears,
    selectedSummary,
    loadList,
    loadDetail,
    handleYearChange,
    handleGenerate,
    exportMarkdown,
  }
}
