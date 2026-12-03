import * as React from 'react';
import { useMemo, useState } from 'react';
import { Box, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useAtomicWidgets } from '../hooks/use-atomic-widgets';
import { filterGroups } from '../utils/filter-groups';
import { getPromotionTiles } from '../utils/get-promotion-tiles';
import { groupWidgets } from '../utils/group-widgets';
import { ElementGroup } from './element-group';
import { ElementsSearch } from './elements-search';
import { NoSearchResults } from './no-search-results';

export function ElementsTab() {
	const [ query, setQuery ] = useState( '' );
	const widgets = useAtomicWidgets();
	const allGroups = useMemo( () => groupWidgets( widgets, getPromotionTiles( widgets ) ), [ widgets ] );
	const groups = filterGroups( allGroups, query );
	const isSearching = query.trim() !== '';

	return (
		<>
			<ElementsSearch value={ query } isSearching={ isSearching } onChange={ setQuery } groups={ groups } />
			<Box sx={ { px: 2 } }>
				{ groups.length === 0 ? (
					<EmptyElements query={ query.trim() } onClear={ () => setQuery( '' ) } />
				) : (
					groups.map( ( group ) => (
						<ElementGroup key={ group.id } group={ group } forceOpen={ isSearching } />
					) )
				) }
			</Box>
		</>
	);
}

function EmptyElements( { query, onClear }: { query: string; onClear: () => void } ) {
	if ( query !== '' ) {
		return <NoSearchResults searchValue={ query } onClear={ onClear } />;
	}

	return (
		<Box sx={ { py: 4, textAlign: 'center' } }>
			<Typography variant="body2" color="text.secondary">
				{ __( 'No atomic elements available.', 'elementor' ) }
			</Typography>
		</Box>
	);
}
