import type { InjectionKey } from 'vue'
import type { CertificateOcrFields } from '@/shared/api/common'

/** 由 useApplicationPage 提供，ProofUpload 在 OCR 识别结果确认后回填当前申报表。 */
export const certificateOcrKey: InjectionKey<(fields: CertificateOcrFields) => void> =
  Symbol('certificateOcr')
