export function renderFooter(): string {
  return `
    <footer class="app-footer">
      <div class="keyboard-hints" aria-label="Keyboard shortcuts">
        <span class="keycap">←</span><span class="keycap">↑</span><span class="keycap">↓</span><span class="keycap">→</span><span>MOVE</span>
        <span class="keycap key-enter">↵</span><span>SELECT</span>
        <span class="keycap">1</span><span class="keycap">–</span><span class="keycap">4</span><span>VIEWS</span>
      </div>
      <p>Sample data · changes save automatically in this browser</p>
    </footer>
  `;
}
