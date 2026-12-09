import { type ComponentType, useSyncExternalStore } from 'react';

export type MyWidgetsSectionStatus = 'listed' | 'empty' | 'promotion';

export type MyWidgetsSectionProps = {
	searchQuery?: string;
	onClearSearch?: () => void;
	onStatusChange?: ( status: MyWidgetsSectionStatus, resultsCount: number ) => void;
};

export type MyWidgetsSection = {
	id: string;
	title: string;
	component: ComponentType< MyWidgetsSectionProps >;
	priority: number;
};

const DEFAULT_PRIORITY = 10;

const registry = new Map< string, MyWidgetsSection >();
const listeners = new Set< () => void >();

let snapshot: MyWidgetsSection[] = [];

export function registerMyWidgetsSection( {
	priority = DEFAULT_PRIORITY,
	...section
}: Omit< MyWidgetsSection, 'priority' > & { priority?: number } ) {
	const existing = registry.get( section.id );

	if ( ! existing || priority <= existing.priority ) {
		registry.set( section.id, { ...section, priority } );
		snapshot = Array.from( registry.values() );
		listeners.forEach( ( listener ) => listener() );
	}
}

export function getMyWidgetsSections(): MyWidgetsSection[] {
	return snapshot;
}

export function subscribeToMyWidgetsSections( listener: () => void ) {
	listeners.add( listener );

	return () => {
		listeners.delete( listener );
	};
}

export function useMyWidgetsSections() {
	return useSyncExternalStore( subscribeToMyWidgetsSections, getMyWidgetsSections );
}
