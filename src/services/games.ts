import type { Question, Subject, Tier } from '../domain/types'
import { recordAnswer, type AnswerResult } from './learning'

/** Mini-games and challenges record answers like practice, at reduced XP (context 'game' / 'challenge'). */
export function recordPlay(
  studentId: string,
  item: { questionId: string; skillId: string; tier: Tier },
  correct: boolean,
  context: 'game' | 'challenge' = 'game',
  subject: Subject = 'math',
): Promise<AnswerResult> {
  const question: Pick<Question, 'id' | 'skillId' | 'subject' | 'tier'> = { id: item.questionId, skillId: item.skillId, subject, tier: item.tier }
  return recordAnswer({ studentId, question, outcome: correct ? 'correct' : 'incorrect', context })
}
