import { useSyncExternalStore } from 'react';

export const ELEMENTS_PANEL_SELECTION = {
	ATOMIC: 'atomic',
	NON_ATOMIC: 'non_atomic',
} as const;

export type ElementsPanelSelection = ( typeof ELEMENTS_PANEL_SELECTION )[ keyof typeof ELEMENTS_PANEL_SELECTION ];

const STORAGE_KEY = 'elementor:new-experience:elements-panel';
const DEFAULT_SELECTION: ElementsPanelSelection = ELEMENTS_PANEL_SELECTION.ATOMIC;
const SELECTIONS: ElementsPanelSelection[] = Object.values( ELEMENTS_PANEL_SELECTION );

const listeners = new Set< () => void >();

let currentSelection: ElementsPanelSelection | null = null;

let switchedFromAtomic = false;

function readStoredSelection(): ElementsPanelSelection {
	try {
		const stored = window.localStorage.getItem( STORAGE_KEY ) as ElementsPanelSelection | null;

		return stored && SELECTIONS.includes( stored ) ? stored : DEFAULT_SELECTION;
	} catch {
		return DEFAULT_SELECTION;
	}
}

export function getElementsPanelSelection(): ElementsPanelSelection {
	currentSelection ??= readStoredSelection();

	return currentSelection;
}

export function consumeSwitchedFromAtomic() {
	const value = switchedFromAtomic;

	switchedFromAtomic = false;

	return value;
}

export function setElementsPanelSelection( selection: ElementsPanelSelection ) {
	if ( selection !== getElementsPanelSelection() ) {
		switchedFromAtomic = selection === ELEMENTS_PANEL_SELECTION.NON_ATOMIC;
	}

	currentSelection = selection;

	try {
		window.localStorage.setItem( STORAGE_KEY, selection );
	} catch {}

	listeners.forEach( ( listener ) => listener() );
}

export function useElementsPanelSelection() {
	return useSyncExternalStore( subscribeToElementsPanelSelection, getElementsPanelSelection );
}

export function subscribeToElementsPanelSelection( listener: () => void ) {
	listeners.add( listener );

	return () => {
		listeners.delete( listener );
	};
}
