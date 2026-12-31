import * as React from 'react';
import { ClearIconButton } from '@elementor/editor-controls';
import { Chip, Stack } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type TypeFilterOption } from '../../../utils/filter-by-type';

type ActiveTypeFiltersProps = {
	options: TypeFilterOption[];
	selectedTypes: string[];
	onChange: ( selectedTypes: string[] ) => void;
};

export const ActiveTypeFilters = ( { options, selectedTypes, onChange }: ActiveTypeFiltersProps ) => {
	if ( ! selectedTypes.length ) {
		return null;
	}

	const activeOptions = options.filter( ( { type } ) => selectedTypes.includes( type ) );

	return (
		<Stack
			direction="row"
			alignItems="center"
			justifyContent="space-between"
			sx={ { flexShrink: 0, px: 2, pb: 1 } }
		>
			<Stack direction="row" gap={ 0.5 } alignItems="center" flexWrap="wrap">
				{ activeOptions.map( ( { type, label } ) => (
					<Chip
						key={ type }
						label={ label }
						onDelete={ () => onChange( selectedTypes.filter( ( selected ) => selected !== type ) ) }
						sx={ chipSx }
						size="tiny"
					/>
				) ) }
			</Stack>
			<ClearIconButton tooltipText={ __( 'Clear Filters', 'elementor' ) } onClick={ () => onChange( [] ) } />
		</Stack>
	);
};

const chipSx = {
	'& .MuiChip-deleteIcon': {
		display: 'none',
		transition: 'opacity 0.2s',
	},
	'&:hover .MuiChip-deleteIcon': {
		display: 'block',
	},
};
