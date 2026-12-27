import { type ComponentType, useSyncExternalStore } from 'react';

export type InjectedTab = {
	id: string;
	label: string;
	component: ComponentType;
};

const registry = new Map< string, InjectedTab >();
const listeners = new Set< () => void >();

let snapshot: InjectedTab[] = [];

export function addInjectedTab( tab: InjectedTab ) {
	registry.set( tab.id, tab );
	snapshot = Array.from( registry.values() );
	listeners.forEach( ( listener ) => listener() );
}

export function __resetInjectedTabs() {
	registry.clear();
	snapshot = [];
	listeners.forEach( ( listener ) => listener() );
}

export function getInjectedTabs(): InjectedTab[] {
	return snapshot;
}

export function subscribeToInjectedTabs( listener: () => void ) {
	listeners.add( listener );

	return () => {
		listeners.delete( listener );
	};
}

export function useInjectedTabs() {
	return useSyncExternalStore( subscribeToInjectedTabs, getInjectedTabs );
}
