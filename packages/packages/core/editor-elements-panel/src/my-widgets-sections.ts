import { type ComponentType } from 'react';

export type MyWidgetsSection = {
	id: string;
	title: string;
	component: ComponentType;
	priority: number;
};

const DEFAULT_PRIORITY = 10;

const registry = new Map< string, MyWidgetsSection >();

export function registerMyWidgetsSection( {
	priority = DEFAULT_PRIORITY,
	...section
}: Omit< MyWidgetsSection, 'priority' > & { priority?: number } ) {
	const existing = registry.get( section.id );

	if ( ! existing || priority <= existing.priority ) {
		registry.set( section.id, { ...section, priority } );
	}
}

export function getMyWidgetsSections(): MyWidgetsSection[] {
	return Array.from( registry.values() );
}
