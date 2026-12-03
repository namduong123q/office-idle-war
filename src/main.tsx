import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Canvas text (damage numbers, room signs) uses these families — load early
// so canvas picks them up instead of falling back to generic sans.
if (document.fonts?.load) {
  document.fonts.load("16px 'SVN-Retron2000'");
  document.fonts.load("700 16px 'SVN-Retron2000'");
  document.fonts.load("16px 'SVN-SchoolBackyard'");
}

createRoot(document.getElementById('root')!).render(<App />);
