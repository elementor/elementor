import * as React from 'react';
import { FilterIcon } from '@elementor/icons';
import { Link, Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useFilterResult } from '../store/filter-result';
import { NO_FILTERS, setStructureFilters, useStructureFilters } from '../store/structure-filters';
import { getEmptyFilterMessage } from './empty-filter-message';

export function StructureFilterEmpty() {
	const { isActive, matchCount, isPageEmpty } = useFilterResult();
	const filters = useStructureFilters();

	// On an empty page the Structure panel shows its own empty state.
	if ( ! isActive || matchCount > 0 || isPageEmpty ) {
		return null;
	}

	return (
		<Stack alignItems="center" sx={ { pt: 3, px: 2, pb: 2, textAlign: 'center' } }>
			<FilterIcon aria-hidden fontSize="small" sx={ { color: 'text.secondary', mb: 1 } } />
			<Typography color="text.primary" sx={ { mb: 0.5 } } variant="subtitle2">
				{ __( 'No matching elements', 'elementor' ) }
			</Typography>
			<Typography color="text.secondary" sx={ { display: 'block', mb: 1.5, lineHeight: 1.45 } } variant="caption">
				{ getEmptyFilterMessage( filters ) }
			</Typography>
			<Link
				color="secondary"
				component="button"
				onClick={ () => setStructureFilters( NO_FILTERS ) }
				type="button"
				variant="caption"
			>
				{ __( 'Clear filters', 'elementor' ) }
			</Link>
		</Stack>
	);
}
