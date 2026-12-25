import { type V1Element } from '@elementor/editor-elements';

const ELEMENTS_TO_JSON_OPTIONS = { remove: [ 'default', 'editSettings', 'defaultEditSettings' ] };

type ElementsCollection = { toJSON: ( options: typeof ELEMENTS_TO_JSON_OPTIONS ) => unknown[] };

export function serializeDocumentElements( container: V1Element ): unknown[] {
	const elements = container.model.get( 'elements' ) as ElementsCollection | undefined;

	return elements?.toJSON( ELEMENTS_TO_JSON_OPTIONS ) ?? [];
}
