import * as React from 'react';
import { FilterIcon } from '@elementor/icons';
import { Link, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useFilterResult } from '../store/filter-result';
import { NO_FILTERS, setStructureFilters, useStructureFilters } from '../store/structure-filters';
import { getEmptyFilterMessage } from './empty-filter-message';

export function StructureFilterEmpty() {
	const { isActive, matchCount } = useFilterResult();
	const filters = useStructureFilters();

	if ( ! isActive || matchCount > 0 ) {
		return null;
	}

	return (
		<div className="elementor-navigator__structure-filter-empty">
			<FilterIcon
				aria-hidden
				fontSize="small"
				sx={ { color: 'text.secondary', display: 'block', margin: '0 auto 8px' } }
			/>
			<Typography className="elementor-navigator__structure-filter-empty__title" variant="subtitle2">
				{ __( 'No matching elements', 'elementor' ) }
			</Typography>
			<Typography
				className="elementor-navigator__structure-filter-empty__message"
				color="text.secondary"
				variant="caption"
			>
				{ getEmptyFilterMessage( filters ) }
			</Typography>
			<Link
				className="elementor-navigator__structure-filter-clear"
				color="secondary"
				component="button"
				onClick={ () => setStructureFilters( NO_FILTERS ) }
				type="button"
				variant="caption"
			>
				{ __( 'Clear filters', 'elementor' ) }
			</Link>
		</div>
	);
}
