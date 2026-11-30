import * as React from 'react';
import { useMemo, useState } from 'react';
import { Box, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { TILES_PER_ROW } from '../consts';
import { useAtomicWidgets } from '../hooks/use-atomic-widgets';
import { filterGroups } from '../utils/filter-groups';
import { getNavigationTarget } from '../utils/get-navigation-target';
import { getPromotionTiles } from '../utils/get-promotion-tiles';
import { groupWidgets } from '../utils/group-widgets';
import { ElementGroup } from './element-group';
import { ElementsSearch } from './elements-search';

export function ElementsTabBody() {
	const widgets = useAtomicWidgets();
	const [ query, setQuery ] = useState( '' );
	const allGroups = useMemo( () => groupWidgets( widgets, getPromotionTiles( widgets ) ), [ widgets ] );
	const groups = filterGroups( allGroups, query );
	const isSearching = query.trim() !== '';

	const onKeyDown = ( event: React.KeyboardEvent< HTMLDivElement > ) => {
		const current = ( event.target as HTMLElement ).closest< HTMLElement >( '[data-nav-item]' );

		if ( ! current ) {
			return;
		}

		const target = getNavigationTarget( {
			items: Array.from( event.currentTarget.querySelectorAll< HTMLElement >( '[data-nav-item]' ) ),
			current,
			key: event.key,
			columns: TILES_PER_ROW,
			isRtl: getComputedStyle( current ).direction === 'rtl',
		} );

		if ( target ) {
			event.preventDefault();
			target.focus();
		}
	};

	return (
		<Box role="group" aria-label={ __( 'Atomic elements', 'elementor' ) } onKeyDown={ onKeyDown }>
			<ElementsSearch value={ query } isSearching={ isSearching } onChange={ setQuery } groups={ groups } />
			<Box sx={ { px: 2 } }>
				{ groups.length === 0 ? (
					<Box sx={ { py: 4, textAlign: 'center' } }>
						<Typography variant="body2" color="text.secondary">
							{ isSearching
								? __(
										'No elements found. Clear the search or switch to the Legacy panel.',
										'elementor'
								  )
								: __( 'No atomic elements available.', 'elementor' ) }
						</Typography>
					</Box>
				) : (
					groups.map( ( group ) => (
						<ElementGroup key={ group.id } group={ group } forceOpen={ isSearching } />
					) )
				) }
			</Box>
		</Box>
	);
}
