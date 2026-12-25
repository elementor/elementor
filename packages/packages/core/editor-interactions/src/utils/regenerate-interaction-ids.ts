import type { ElementInteractions } from '../types';
import { createString } from './prop-value-utils';
import { generateTempInteractionId } from './temp-id-utils';

export function regenerateInteractionIds( interactions: ElementInteractions ): ElementInteractions {
	const updatedInteractions = structuredClone( interactions );

	updatedInteractions.items?.forEach( ( interaction ) => {
		if ( interaction.$$type === 'interaction-item' && interaction.value ) {
			interaction.value.interaction_id = createString( generateTempInteractionId() );
		}
	} );

	return updatedInteractions;
}
