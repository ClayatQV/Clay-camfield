/** The six steps of a concept lesson (v0.2 §1), in order. The same for every concept. */
export type StepId = 'rule' | 'fingers' | 'demos' | 'licks' | 'record' | 'apply'
export const STEPS: { id: StepId; n: number; title: string }[] = [
  { id: 'rule', n: 0, title: 'The rule' },
  { id: 'fingers', n: 1, title: 'Under the fingers' },
  { id: 'demos', n: 2, title: 'Demo lines' },
  { id: 'licks', n: 3, title: 'Licks' },
  { id: 'record', n: 4, title: 'On the record' },
  { id: 'apply', n: 5, title: 'Apply it' },
]
