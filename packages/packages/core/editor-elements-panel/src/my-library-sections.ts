import { type ComponentType } from 'react';

export type MyLibrarySection = {
	id: string;
	title: string;
	component: ComponentType;
	priority: number;
};

const DEFAULT_PRIORITY = 10;

const registry = new Map< string, MyLibrarySection >();

export function registerMyLibrarySection( {
	priority = DEFAULT_PRIORITY,
	...section
}: Omit< MyLibrarySection, 'priority' > & { priority?: number } ) {
	const existing = registry.get( section.id );

	if ( ! existing || priority <= existing.priority ) {
		registry.set( section.id, { ...section, priority } );
	}
}

export function getMyLibrarySections(): MyLibrarySection[] {
	return Array.from( registry.values() );
}
