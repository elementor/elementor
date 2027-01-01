import {
	createElement,
	type CreateElementParams,
	getContainer,
	selectElement,
	type V1Element,
} from '@elementor/editor-elements';

import { prepareWidgetTemplateForInsert } from '../prepare-widget-template-for-insert';
import { type CompositeWidgetDefinition } from '../types';

const placedDrafts = new Map< string, string >();

export function placeDraftWidget( definition: CompositeWidgetDefinition ) {
	const placedId = placedDrafts.get( definition.id );

	if ( placedId && getContainer( placedId ) ) {
		selectElement( placedId );

		return;
	}

	const placed = createElement( {
		container: getContainer( 'document' ) as V1Element,
		model: prepareWidgetTemplateForInsert( definition ) as CreateElementParams[ 'model' ],
	} );

	placedDrafts.set( definition.id, placed.id );
	selectElement( placed.id );
}
