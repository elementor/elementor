import { getSessionStorageItem, setSessionStorageItem } from '@elementor/session';

type Listener = () => void;

const listeners = new Map< string, Set< Listener > >();

export const getElementStateKey = ( elementId: string, key: string ) =>
	`elementor/editor-state/${ elementId }/${ key }`;

export function getElementState< T >( elementId: string, key: string ): T | undefined {
	return getSessionStorageItem< T >( getElementStateKey( elementId, key ) );
}

export function setElementState< T >( elementId: string, key: string, value: T ) {
	const lookup = getElementStateKey( elementId, key );

	setSessionStorageItem( lookup, value );

	listeners.get( lookup )?.forEach( ( listener ) => listener() );
}

export function subscribeToElementState( elementId: string, key: string, listener: Listener ) {
	const lookup = getElementStateKey( elementId, key );
	const keyListeners = listeners.get( lookup ) ?? new Set< Listener >();

	keyListeners.add( listener );
	listeners.set( lookup, keyListeners );

	return () => {
		keyListeners.delete( listener );

		if ( ! keyListeners.size ) {
			listeners.delete( lookup );
		}
	};
}
