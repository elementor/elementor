import * as React from 'react';
import { useMemo } from 'react';
import { Box, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useAtomicWidgets } from '../hooks/use-atomic-widgets';
import { filterGroups } from '../utils/filter-groups';
import { getPromotionTiles } from '../utils/get-promotion-tiles';
import { groupWidgets } from '../utils/group-widgets';
import { ElementGroup } from './element-group';
import { ElementsSearch } from './elements-search';

type Props = {
	query: string;
	onQueryChange: ( value: string ) => void;
};

export function ElementsTab( { query, onQueryChange }: Props ) {
	const widgets = useAtomicWidgets();
	const allGroups = useMemo( () => groupWidgets( widgets, getPromotionTiles( widgets ) ), [ widgets ] );
	const groups = filterGroups( allGroups, query );
	const isSearching = query.trim() !== '';

	return (
		<>
			<ElementsSearch value={ query } isSearching={ isSearching } onChange={ onQueryChange } groups={ groups } />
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
		</>
	);
}
