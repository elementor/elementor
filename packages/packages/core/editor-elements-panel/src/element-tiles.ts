import { useSyncExternalStore } from 'react';

export type RegisteredElementTile = {
	elType: string;
	widgetType: string;
	title: string;
	icon?: string;
	keywords?: string[];
	groupId: string;
	custom?: Record< string, unknown >;
	favoritable?: boolean;
	editable?: boolean;
	showInPanel?: boolean;
	hideOnSearch?: boolean;
	newUntilVersion?: string;
};

const registry = new Map< string, RegisteredElementTile[] >();
const listeners = new Set< () => void >();

let snapshot: RegisteredElementTile[] = [];

/**
 * Lists tiles that are not registered widget types in the elements panel. Registering the same id again
 * replaces that source's tiles.
 * @param id
 * @param tiles
 */
export function registerElementTiles( id: string, tiles: RegisteredElementTile[] ) {
	registry.set( id, tiles );
	snapshot = Array.from( registry.values() ).flat();
	listeners.forEach( ( listener ) => listener() );
}

export function getRegisteredElementTiles(): RegisteredElementTile[] {
	return snapshot;
}

export function subscribeToRegisteredElementTiles( listener: () => void ) {
	listeners.add( listener );

	return () => {
		listeners.delete( listener );
	};
}

export function useRegisteredElementTiles() {
	return useSyncExternalStore( subscribeToRegisteredElementTiles, getRegisteredElementTiles );
}
