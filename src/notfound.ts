/**
 * 404 page (404.html, served by Netlify for every unknown address): dark like the film scenes,
 * with film grain, the homepage navigation and a link back to the start.
 */
import './styles/index.css';
import './styles/film.css';
import { initNavGlass, initNavWave, initSignupLinks } from './common';
import { mountFilmGrain } from './components/film-grain';

initSignupLinks();
initNavGlass();
initNavWave();
const grain = document.querySelector<HTMLElement>('[data-notfound-grain]');
if (grain) mountFilmGrain(grain);
