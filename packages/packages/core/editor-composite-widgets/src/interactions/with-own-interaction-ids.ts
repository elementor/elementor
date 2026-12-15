import { type V1ElementData } from '@elementor/editor-elements';
import { regenerateInteractionIds } from '@elementor/editor-interactions';

// Editor-interactions only regenerates ids on duplicate and paste (not on create or drop),
// and repeater "Add" doesn't go through preview/drop, so every cloned template node gets fresh ids here.
export function withOwnInteractionIds( element: V1ElementData ): V1ElementData {
	const { interactions } = element;

	return {
		...element,
		...( interactions &&
			typeof interactions === 'object' && { interactions: regenerateInteractionIds( interactions ) } ),
		elements: ( element.elements ?? [] ).map( withOwnInteractionIds ),
	};
}
