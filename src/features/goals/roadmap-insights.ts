import type { Goal } from '../habits/habit-storage';

const DAY = 86400000;
const asDay = (value?: string): number | undefined => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(date) ? date : undefined;
};

export type InsightsRange = 'all' | '90days';
export type InsightMilestone = { goal: Goal; startDate: string; dueDate?: string; steps: NonNullable<Goal['subSteps']>; done: number; total: number };

export function roadmapInsightData(goals: Goal[], range: InsightsRange, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const horizon = today + 90 * DAY;
  const milestones: InsightMilestone[] = goals.filter((goal) => goal.type === 'long-term').map((goal) => {
    const count = Math.max(0, Math.floor(goal.progressTarget ?? 0));
    const steps = goal.subSteps?.length ? goal.subSteps : Array.from({ length: count }, (_, index) => ({ id: `${goal.id}-step-${index + 1}`, title: `Step ${index + 1}`, completed: index < Math.min(count, Math.floor(goal.progress ?? 0)) }));
    return { goal, startDate: goal.createdOn, dueDate: goal.targetDate, steps, done: steps.filter((step) => step.completed).length, total: steps.length };
  }).filter((item) => {
    if (range === 'all') return true;
    const start = asDay(item.startDate) ?? today;
    const due = asDay(item.dueDate) ?? start;
    return start <= horizon && due >= today;
  }).sort((a, b) => (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31'));

  const totalSteps = milestones.reduce((sum, item) => sum + item.total, 0);
  const doneSteps = milestones.reduce((sum, item) => sum + item.done, 0);
  const doneMilestones = milestones.filter((item) => item.goal.completed).length;
  const remainingSteps = totalSteps - doneSteps;
  const estimatedFinish = new Date(today + remainingSteps * 7 * DAY);
  const dueEvents = milestones.flatMap((item) => [
    ...(!item.goal.completed && item.dueDate ? [{ date: item.dueDate, title: item.goal.title }] : []),
    ...item.steps.filter((step) => !step.completed && step.targetDate).map((step) => ({ date: step.targetDate!, title: item.goal.title })),
  ]).filter((event) => asDay(event.date) !== undefined).sort((a, b) => a.date.localeCompare(b.date));
  const nextDue = dueEvents.find((event) => (asDay(event.date) ?? 0) >= today) ?? dueEvents[0];
  const nextDueDays = nextDue ? Math.round(((asDay(nextDue.date) ?? today) - today) / DAY) : undefined;

  const dated = milestones.flatMap((item) => {
    const start = asDay(item.startDate);
    const end = asDay(item.dueDate);
    return start !== undefined && end !== undefined ? [{ start, end }] : [];
  });
  const rangeStart = dated.length ? Math.min(...dated.map((item) => item.start)) : today;
  const rangeEnd = dated.length ? Math.max(...dated.map((item) => item.end)) : rangeStart;
  const span = Math.max(DAY, rangeEnd - rangeStart);
  const timeline = milestones.map((item) => {
    const start = asDay(item.startDate);
    const end = asDay(item.dueDate);
    return { ...item, left: start === undefined ? 0 : Math.max(0, Math.min(100, (start - rangeStart) / span * 100)), width: start === undefined || end === undefined ? 0 : Math.max(.8, (end - start) / span * 100), overdue: end !== undefined && end < today && !item.goal.completed };
  });

  const byMonth = new Map<string, number>();
  milestones.forEach((item) => item.steps.filter((step) => !step.completed && step.targetDate).forEach((step) => {
    const time = asDay(step.targetDate);
    if (time === undefined || time < today) return;
    const date = new Date(time);
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    byMonth.set(key, (byMonth.get(key) ?? 0) + 1);
  }));
  const lastDue = milestones.reduce((latest, item) => Math.max(latest, asDay(item.dueDate) ?? 0), today);
  const months: Array<{ key: string; label: string; count: number }> = [];
  for (let date = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1); date <= lastDue; date = new Date(Date.UTC(new Date(date).getUTCFullYear(), new Date(date).getUTCMonth() + 1, 1)).getTime()) {
    const month = new Date(date);
    const key = `${month.getUTCFullYear()}-${String(month.getUTCMonth() + 1).padStart(2, '0')}`;
    months.push({ key, label: new Intl.DateTimeFormat(undefined, { month: 'short', timeZone: 'UTC' }).format(month), count: byMonth.get(key) ?? 0 });
  }
  const tallestMonth = months.reduce<(typeof months)[number] | undefined>((best, month) => !best || month.count > best.count ? month : best, undefined);

  const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * DAY;
  const weeks = Array.from({ length: 8 }, (_, index) => {
    const start = monday - (7 - index) * 7 * DAY;
    const end = start + 7 * DAY;
    const count = milestones.reduce((sum, item) => sum + item.steps.filter((step) => {
      const doneAt = Date.parse(step.doneAt ?? '');
      return step.completed && Number.isFinite(doneAt) && doneAt >= start && doneAt < end;
    }).length, 0);
    return { key: new Date(start).toISOString().slice(0, 10), label: new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(start)), count };
  });
  const lastFour = weeks.slice(-4);
  const pace = lastFour.reduce((sum, week) => sum + week.count, 0) / 4;
  const bestWeek = weeks.reduce<(typeof weeks)[number] | undefined>((best, week) => !best || week.count > best.count ? week : best, undefined);

  const notes: Array<{ text: string; good: boolean }> = [];
  milestones.forEach((item) => {
    const start = asDay(item.startDate);
    const undated = item.steps.filter((step) => !step.targetDate).length;
    if (start !== undefined && start >= today && start <= horizon && undated) notes.push({ text: `${item.goal.title} starts in ${Math.round((start - today) / DAY)} days. ${undated} of its steps have no due date yet.`, good: false });
  });
  if (months.length) {
    const average = months.reduce((sum, month) => sum + month.count, 0) / months.length;
    months.forEach((month) => {
      if (month.count >= average + 2) {
        const across = milestones.filter((item) => item.steps.some((step) => !step.completed && step.targetDate?.startsWith(month.key))).length;
        notes.push({ text: `${month.label} is packed. ${month.count} steps are due across ${across} milestones.`, good: false });
      }
    });
  }
  milestones.forEach((item) => { if (item.total && item.done / item.total >= .5) notes.push({ text: `${item.goal.title} is halfway. ${item.done} of ${item.total} steps done.`, good: true }); });
  return { milestones, totalSteps, doneSteps, doneMilestones, remainingSteps, estimatedFinish, nextDue, nextDueDays, timeline, rangeStart, rangeEnd, months, tallestMonth, weeks, pace, bestWeek, notes: notes.slice(0, 3) };
}

export function formatInsightDate(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(`${value}T00:00:00Z`) : value;
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
}
