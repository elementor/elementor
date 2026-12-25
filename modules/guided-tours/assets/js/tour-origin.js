import { ORIGIN_STORAGE_KEY } from './constants';

export const rememberTourOrigin = () => {
	try {
		window.sessionStorage.setItem( ORIGIN_STORAGE_KEY, window.location.href );
	} catch ( error ) {}
};

export const clearTourOrigin = () => {
	try {
		window.sessionStorage.removeItem( ORIGIN_STORAGE_KEY );
	} catch ( error ) {}
};

export const restoreTourOrigin = () => {
	let origin = null;

	try {
		origin = window.sessionStorage.getItem( ORIGIN_STORAGE_KEY );
	} catch ( error ) {}

	clearTourOrigin();

	if ( origin && origin !== window.location.href ) {
		window.location.assign( origin );
	}
};
