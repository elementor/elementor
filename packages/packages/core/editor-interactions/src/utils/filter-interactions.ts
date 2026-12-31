import { type ElementInteractions, type InteractionItemPropValue } from '@elementor/editor-elements';

import { isSupportedInteractionItem } from './is-supported-interaction-item';

export const filterInteractions = ( interactions: InteractionItemPropValue[] ) => {
	return interactions.filter( ( interaction ) => {
		return isSupportedInteractionItem( interaction );
	} );
};

export const getHiddenInteractions = ( stored: ElementInteractions | undefined ) => {
	return ( stored?.items ?? [] ).filter( ( interaction ) => ! isSupportedInteractionItem( interaction ) );
};

export const withHiddenInteractions = (
	visible: ElementInteractions | undefined,
	stored: ElementInteractions | undefined
): ElementInteractions => {
	return {
		version: visible?.version ?? stored?.version ?? 1,
		items: [ ...( visible?.items ?? [] ), ...getHiddenInteractions( stored ) ],
	};
};
