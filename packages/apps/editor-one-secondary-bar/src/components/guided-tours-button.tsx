import * as React from 'react';
import { bindMenu, bindTrigger, IconButton, Menu, MenuItem, usePopupState } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type GuidedToursConfig } from '../types';
import { GuidedToursIcon } from './guided-tours-icon';

const TOUR_ORIGIN_STORAGE_KEY = 'elementorGuidedToursOrigin';

type Props = {
	guidedTours: GuidedToursConfig;
};

const restartTour = async ( { ajax }: GuidedToursConfig, tourId: string ) => {
	const body = new URLSearchParams( { action: ajax.action, nonce: ajax.nonce, tourId } );

	try {
		const response = await fetch( ajax.url, { method: 'POST', credentials: 'same-origin', body } );

		if ( ! response.ok ) {
			return;
		}

		const { success, data } = await response.json();

		if ( ! success ) {
			return;
		}

		window.sessionStorage.setItem( TOUR_ORIGIN_STORAGE_KEY, window.location.href );
		window.location.assign( data.url );
	} catch {
		// The menu stays usable; the user can click the tour again.
	}
};

export function GuidedToursButton( { guidedTours }: Props ) {
	const popupState = usePopupState( { variant: 'popover', popupId: 'editor-one-secondary-bar-guided-tours' } );

	return (
		<>
			<IconButton
				aria-label={ __( 'Guided tours', 'elementor' ) }
				disableRipple
				sx={ {
					height: '100%',
					paddingBlock: 0,
					paddingInline: '14px',
					borderRadius: 0,
					'&:hover': { backgroundColor: 'transparent' },
				} }
				{ ...bindTrigger( popupState ) }
			>
				<GuidedToursIcon sx={ { fontSize: 18 } } />
			</IconButton>
			<Menu { ...bindMenu( popupState ) }>
				{ guidedTours.items.map( ( { id, label } ) => (
					<MenuItem
						key={ id }
						onClick={ () => {
							popupState.close();
							restartTour( guidedTours, id );
						} }
					>
						{ label }
					</MenuItem>
				) ) }
			</Menu>
		</>
	);
}
