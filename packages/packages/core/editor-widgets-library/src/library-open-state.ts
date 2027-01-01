import { useSyncExternalStore } from 'react';

const listeners = new Set< () => void >();

let isOpen = false;

function setIsOpen( value: boolean ) {
	isOpen = value;
	listeners.forEach( ( listener ) => listener() );
}

function subscribe( listener: () => void ) {
	listeners.add( listener );

	return () => {
		listeners.delete( listener );
	};
}

export const openLibrary = () => setIsOpen( true );

export const closeLibrary = () => setIsOpen( false );

export const useIsLibraryOpen = () => useSyncExternalStore( subscribe, () => isOpen );
