export function panel(content: string, className = ''): string {
  return `<section class="panel ${className}">${content}</section>`;
}
