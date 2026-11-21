import './app/tokens.css';
import './app/globals.css';
import { renderApp } from './app/app';

const root = document.querySelector<HTMLDivElement>('#app');

if (!root) {
  throw new Error('App root element #app was not found.');
}

renderApp(root);
