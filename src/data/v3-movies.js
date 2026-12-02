import { embeddedMovies } from './v3-movie-urls.js';
export function getV3Movie(kind,id=0){return embeddedMovies[kind]?.[id]??null;}
