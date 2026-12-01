import { type Props } from '@elementor/editor-props';
import { __privateRunCommandSync as runCommandSync } from '@elementor/editor-v1-adapters';

import { type ElementID } from '../types';
import { getContainer } from './get-container';
import { type V1Element } from './types';

export type UpdateElementSettingsArgs = {
	id: ElementID | ElementID[];
	props: Props;
	withHistory?: boolean;
};

export const updateElementSettings = ( { id, props, withHistory = true }: UpdateElementSettingsArgs ) => {
	const containers = ( Array.isArray( id ) ? id : [ id ] )
		.map( ( elementId ) => getContainer( elementId ) )
		.filter( ( container ): container is V1Element => !! container );

	if ( ! containers.length ) {
		return;
	}

	const args = {
		...( 1 === containers.length ? { container: containers[ 0 ] } : { containers } ),
		settings: { ...props },
	};

	if ( withHistory ) {
		runCommandSync( 'document/elements/settings', args );
	} else {
		runCommandSync( 'document/elements/set-settings', args, { internal: true } );
	}
};
