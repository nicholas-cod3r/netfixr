import type { Messages, Notice } from '../i18n/messages.ts'

interface Props {
  readonly notice: Notice
  readonly t: Messages
}

const goodNotices: readonly Notice[] = ['solved', 'repaired']

/** Jumps into sight, because it appears away from where the player is looking. */
export const NoticeText = ({ notice, t }: Props) => {
  const isGood = goodNotices.includes(notice)
  return (
    <span className={isGood ? 'notice good' : 'notice'}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx={12} cy={12} r={11} />
        <path d={isGood ? 'M 6.5 12.5 L 10.5 16.5 L 17.5 8.5' : 'M 12 6 V 13.5 M 12 17.6 V 17.7'} />
      </svg>
      {t.notices[notice]}
    </span>
  )
}
