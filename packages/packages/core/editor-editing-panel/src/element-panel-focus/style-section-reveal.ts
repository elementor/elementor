import { useSyncExternalStore } from 'react';

type RevealRequest = {
	elementId: string;
	sectionName: string;
};

let pendingReveal: RevealRequest | null = null;
const listeners = new Set< () => void >();

const notify = () => listeners.forEach( ( listener ) => listener() );

const subscribe = ( listener: () => void ) => {
	listeners.add( listener );

	return () => {
		listeners.delete( listener );
	};
};

const getPendingReveal = () => pendingReveal;

export function requestStyleSectionReveal( request: RevealRequest ) {
	pendingReveal = request;
	notify();
}

export function clearStyleSectionReveal() {
	if ( ! pendingReveal ) {
		return;
	}

	pendingReveal = null;
	notify();
}

export function useStyleSectionReveal( elementId: string, sectionName: string ) {
	const request = useSyncExternalStore( subscribe, getPendingReveal, getPendingReveal );

	return request?.elementId === elementId && request.sectionName === sectionName;
}
