import { describe, expect, it } from 'vitest';
import type { Question } from '@/data/curriculum';
import { batchSchema } from '@/lib/pdf-structure';

const answerSchema = batchSchema.shape.questions.element.shape.answer;

describe('PDF question answer indices', () => {
  it.each([0, 1, 2, 3])('accepts option index %s with the curriculum answer type', (value) => {
    const answer: Question['answer'] = answerSchema.parse(value);
    expect(answer).toBe(value);
  });

  it.each([-1, 4, 1.5, '0', null])('rejects invalid option index %s', (value) => {
    expect(answerSchema.safeParse(value).success).toBe(false);
  });
});