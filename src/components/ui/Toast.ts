export function renderToast(message: string): string {
  return `<div class="toast" role="status"><span class="toast-check">✓</span><span>${message}</span></div>`;
}
