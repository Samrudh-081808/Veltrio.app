import { addDays, dailySummary, fromDateKey, longestStreak, perfectDayCount, progressOn } from '../../features/habits/habit-calculations';
import type { DateKey, Habit, HabitLog } from '../../features/habits/habit-types';
import { milestones } from './YearView';

export function renderMilestonesView(habits: Habit[], logs: HabitLog, date: DateKey): string {
  const firstHabit = habits.length
    ? habits.reduce((earliest, habit) => habit.createdOn < earliest ? habit.createdOn : earliest, habits[0].createdOn)
    : null;
  const firstLog = Object.entries(logs).filter(([day, entries]) => day <= date && Object.values(entries).some((value) => value > 0)).map(([day]) => day).sort()[0] as DateKey | undefined;
  const historyStart = firstHabit && firstLog ? firstHabit < firstLog ? firstHabit : firstLog : firstHabit ?? firstLog ?? date;
  let checkins = 0;
  for (const [day, entries] of Object.entries(logs)) {
    if (day >= historyStart && day <= date) checkins += Object.values(entries).filter((value) => value > 0).length;
  }
  const values = {
    streak: Math.max(0, ...habits.map((habit) => longestStreak(habit, logs, habit.createdOn, date))),
    checkins,
    perfect: perfectDayCount(habits, logs, historyStart, date),
  };
  const cardFor = (item: typeof milestones[number], index: number): string => {
    const value = values[item.kind as keyof typeof values];
    const unlocked = value >= item.goal;
    const icon = badgeIcon(item.kind, unlocked);
    const id = `${item.kind}-${item.goal}`;
    return `<div class="milestone-card-wrap ${index % 4 >= 2 ? 'popover-opens-left' : 'popover-opens-right'}" style="--milestone:${item.color}"><div class="milestone-card ${unlocked ? 'is-unlocked' : ''}"><span class="milestone-badge">${icon}</span><strong>${item.label}</strong><small>${unlocked ? 'Reached' : `${Math.min(value, item.goal)} / ${item.goal}`}</small><i><b style="width:${Math.min(100, Math.round(value / item.goal * 100))}%"></b></i></div>${renderMilestoneDetail(item, value, date, historyStart, habits, logs, id)}</div>`;
  };
  const reached = milestones.filter((item) => values[item.kind as keyof typeof values] >= item.goal).length;
  const groups = [
    { kind: 'checkins', title: 'Check-ins' }, { kind: 'perfect', title: 'Perfect days' }, { kind: 'streak', title: 'Streaks' },
  ] as const;
  const sections = groups.map((group) => `<section class="milestone-group"><h2>${group.title}</h2><div class="milestone-group-grid">${milestones.filter((item) => item.kind === group.kind).map((item, index) => cardFor(item, index)).join('')}</div></section>`).join('');
  return `<div class="milestones-view"><header class="view-heading"><div><span class="eyebrow">${reached} OF ${milestones.length} REACHED</span><h1>Milestones</h1></div></header>${habits.length ? '' : '<section class="view-empty-banner"><span class="view-empty-mark" aria-hidden="true">✦</span><div><span class="eyebrow">A LITTLE PROGRESS ADDS UP</span><h2>Your milestones are ready when you are.</h2><p>Every check-in brings the first streak within reach.</p></div><button type="button" class="empty-state-cta" data-new-habit>Create a habit <span aria-hidden="true">↗</span></button></section>'}<div class="milestone-groups">${sections}</div></div>`;
}

function renderMilestoneDetail(item: typeof milestones[number], value: number, date: DateKey, from: DateKey, habits: Habit[], logs: HabitLog, id: string): string {
  const unlocked = value >= item.goal;
  const reachedOn = unlocked ? milestoneReachDate(item.kind, item.goal, from, date, habits, logs) : null;
  const description = item.kind === 'checkins'
    ? 'A check-in is recorded whenever you log progress for a habit.'
    : item.kind === 'perfect'
      ? 'A perfect day means every habit scheduled that day was completed.'
      : 'A streak counts consecutive scheduled completions for one habit.';
  const displayDate = reachedOn ? fromDateKey(reachedOn).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Not reached yet';
  return `<div class="milestone-detail-popover" id="milestone-detail-${id}" role="tooltip" style="--milestone:${item.color}"><span class="milestone-badge">${badgeIcon(item.kind, unlocked)}</span><span class="eyebrow">${item.kind === 'checkins' ? 'CHECK-IN MILESTONE' : item.kind === 'perfect' ? 'PERFECT-DAY MILESTONE' : 'STREAK MILESTONE'}</span><h3>${item.label}</h3><p>${description}</p><div class="milestone-detail-stat"><span>Progress</span><strong>${Math.min(value, item.goal).toLocaleString()} / ${item.goal.toLocaleString()}</strong></div><div class="milestone-detail-stat"><span>${unlocked ? 'Reached on' : 'Status'}</span><strong>${displayDate}</strong></div></div>`;
}

function milestoneReachDate(kind: string, goal: number, from: DateKey, through: DateKey, habits: Habit[], logs: HabitLog): DateKey | null {
  if (kind === 'checkins') {
    let count = 0;
    for (const day of Object.keys(logs).filter((key) => key >= from && key <= through).sort() as DateKey[]) {
      count += Object.values(logs[day] ?? {}).filter((value) => value > 0).length;
      if (count >= goal) return day;
    }
  }
  if (kind === 'perfect') {
    let count = 0;
    for (let day = from; day <= through; day = addDays(day, 1)) {
      if (dailySummary(habits, logs, day).perfect && ++count >= goal) return day;
    }
  }
  if (kind === 'streak') {
    for (const habit of habits) {
      let streak = 0;
      for (let day = from < habit.createdOn ? habit.createdOn : from; day <= through; day = addDays(day, 1)) {
        if (!progressOn(habit, logs, day).scheduled) continue;
        streak = progressOn(habit, logs, day).complete ? streak + 1 : 0;
        if (streak >= goal) return day;
      }
    }
  }
  return null;
}

function badgeIcon(kind: string, unlocked: boolean): string {
  if (!unlocked) return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15" r="1"/></svg>';
  return kind === 'checkins' ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>' : kind === 'perfect' ? '<span class="milestone-flame" aria-hidden="true">🏆</span>' : '<span class="milestone-flame" aria-hidden="true">🔥</span>';
}
