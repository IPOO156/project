import type { InjectionKey } from 'vue'
import type { AchievementExtra } from '@/shared/api/achievements'

/** 由 useApplicationPage 提供，ProofUpload 在成果墙选材后回填当前申报表。 */
export const achievementPrefillKey: InjectionKey<
  (extra: AchievementExtra) => void | Promise<void>
> = Symbol('achievementPrefill')
