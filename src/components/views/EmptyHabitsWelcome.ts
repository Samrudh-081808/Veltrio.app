export function renderEmptyHabitsWelcome(context: 'today' | 'manager' = 'today'): string {
  const heading = context === 'manager' ? 'Your habits, all in one place.' : 'Make room for one small win.';
  const description = context === 'manager'
    ? 'Create a habit to organize your routine, choose its schedule, and manage it here.'
    : 'Choose a habit you can repeat on an ordinary day. Veltrio will help you keep track as it becomes part of your rhythm.';
  const label = context === 'manager' ? 'MANAGE YOUR HABITS' : 'A FRESH START';
  const action = context === 'manager' ? 'Create a habit' : 'Create your first habit';
  return `
    <section class="today-empty-state">
      <div class="empty-state-orbit" aria-hidden="true"><span>✳</span><i></i><b></b></div>
      <span class="eyebrow">${label}</span>
      <h2>${heading}</h2>
      <p>${description}</p>
      <div class="empty-state-ideas">
        <button class="empty-idea-chip" type="button" data-empty-idea="Drink a glass of water">Drink a glass of water</button>
        <button class="empty-idea-chip" type="button" data-empty-idea="Stretch for five minutes">Stretch for five minutes</button>
        <button class="empty-idea-chip" type="button" data-empty-idea="Read a few pages">Read a few pages</button>
      </div>
      <button class="empty-state-cta" type="button" data-new-habit>${action} <span aria-hidden="true">↗</span></button>
    </section>
  `;
}
