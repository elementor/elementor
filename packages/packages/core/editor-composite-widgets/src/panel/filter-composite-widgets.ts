import { type CompositeWidgetDefinition } from '../types';

export function filterCompositeWidgets(
	definitions: CompositeWidgetDefinition[],
	searchQuery: string
): CompositeWidgetDefinition[] {
	const query = searchQuery.trim().toLowerCase();

	return definitions.filter( ( { title } ) => title.toLowerCase().includes( query ) );
}
