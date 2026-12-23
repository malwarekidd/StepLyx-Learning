export type NodeKind = "star" | "lightning" | "review" | "checkpoint";

export interface PdfSection {
  id: string;
  code: string; // e.g. "§1.2"
  title: string;
  page: number;
}

export interface Rule {
  id: string;
  sectionId: string;
  title: string;
  statement: string;
  formula: string;
  example: { problem: string; solution: string[] };
}

export interface Question {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
  ruleId: string;
  /** Step-by-step guidance for this exact question (stops before the answer). */
  steps: string[];
  explanation?: string;
  sourcePage?: number;
}

export interface Lesson {
  id: string;
  title: string;
  kind: NodeKind;
  sectionId: string;
  questions: Question[];
  insufficient?: string;
}

export interface Unit {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  tone: 1 | 2 | 3;
  lessons: Lesson[];
}

export interface Curriculum {
  source: { file: string; pages: number; subject: string; grade: string };
  sections: PdfSection[];
  rules: Rule[];
  units: Unit[];
}

export const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

export function allLessons(c: Curriculum): Lesson[] {
  return c.units.flatMap((u) => u.lessons);
}

export function findLesson(id: string, c: Curriculum) {
  for (const unit of c.units) {
    const lesson = unit.lessons.find((l) => l.id === id);
    if (lesson) return { unit, lesson };
  }
  return undefined;
}

export function getRule(id: string, c: Curriculum): Rule | undefined {
  return c.rules.find((r) => r.id === id);
}

export function getSection(id: string, c: Curriculum): PdfSection | undefined {
  return c.sections.find((s) => s.id === id);
}

export function curriculumStats(c: Curriculum) {
  const lessons = allLessons(c);
  return {
    units: c.units.length,
    lessons: lessons.length,
    questions: lessons.reduce((n, l) => n + l.questions.length, 0),
    rules: c.rules.length,
    sections: c.sections.length,
  };
}
