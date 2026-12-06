import { renderMan } from './portraits/man.js';
import { renderWoman } from './portraits/woman.js';
import { renderEinstein } from './portraits/einstein.js';

export const portraits = [
  { id: 'mann', name: 'Der Mann', render: renderMan },
  { id: 'frau', name: 'Die Frau', render: renderWoman },
  { id: 'einstein', name: 'Albert Einstein', render: renderEinstein },
];
