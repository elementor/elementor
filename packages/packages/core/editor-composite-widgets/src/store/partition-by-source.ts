import { type CompositeWidgetDefinitions, type CompositeWidgetSource } from '../types';

export function partitionBySource(
	definitions: CompositeWidgetDefinitions
): Record< CompositeWidgetSource, CompositeWidgetDefinitions > {
	const partitions: Record< CompositeWidgetSource, CompositeWidgetDefinitions > = { code: {}, site: {} };

	Object.entries( definitions ).forEach( ( [ id, definition ] ) => {
		partitions[ definition.source === 'site' ? 'site' : 'code' ][ id ] = definition;
	} );

	return partitions;
}
