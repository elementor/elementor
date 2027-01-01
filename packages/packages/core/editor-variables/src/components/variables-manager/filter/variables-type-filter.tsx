import * as React from 'react';
import { ClearIconButton } from '@elementor/editor-controls';
import { PopoverBody, PopoverHeader } from '@elementor/editor-ui';
import { FilterIcon } from '@elementor/icons';
import {
	bindPopover,
	bindToggle,
	Checkbox,
	Chip,
	Divider,
	MenuItem,
	MenuList,
	Popover,
	Stack,
	ToggleButton,
	Tooltip,
	Typography,
	usePopupState,
} from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type TypeFilterOption } from '../../../utils/filter-by-type';

const POPOVER_WIDTH = 344;
const POPOVER_HORIZONTAL_OFFSET = -21;

type VariablesTypeFilterProps = {
	options: TypeFilterOption[];
	selectedTypes: string[];
	onChange: ( selectedTypes: string[] ) => void;
};

export const VariablesTypeFilter = ( { options, selectedTypes, onChange }: VariablesTypeFilterProps ) => {
	const popupState = usePopupState( {
		variant: 'popover',
		disableAutoFocus: true,
	} );

	const toggleType = ( type: string ) => {
		const isSelected = selectedTypes.includes( type );

		onChange( isSelected ? selectedTypes.filter( ( selected ) => selected !== type ) : [ ...selectedTypes, type ] );
	};

	return (
		<>
			<Tooltip title={ __( 'Filters', 'elementor' ) } placement="top">
				<ToggleButton value="filter" size="tiny" selected={ popupState.isOpen } { ...bindToggle( popupState ) }>
					<FilterIcon fontSize="tiny" />
				</ToggleButton>
			</Tooltip>
			<Popover
				sx={ { maxWidth: `${ POPOVER_WIDTH }px` } }
				anchorOrigin={ { vertical: 'top', horizontal: 'right' } }
				transformOrigin={ { vertical: 'top', horizontal: POPOVER_HORIZONTAL_OFFSET } }
				{ ...bindPopover( popupState ) }
			>
				<PopoverHeader
					actions={
						selectedTypes.length
							? [
									<ClearIconButton
										key="clear-all-button"
										tooltipText={ __( 'Clear all', 'elementor' ) }
										onClick={ () => onChange( [] ) }
									/>,
							  ]
							: []
					}
					onClose={ popupState.close }
					title={ __( 'Filters', 'elementor' ) }
					icon={ <FilterIcon fontSize="tiny" /> }
				/>
				<Divider sx={ { borderWidth: '1px 0 0 0' } } />
				<PopoverBody width={ POPOVER_WIDTH } height="auto">
					<MenuList>
						{ options.map( ( option ) => (
							<MenuItem key={ option.type } onClick={ () => toggleType( option.type ) }>
								<TypeFilterRow option={ option } checked={ selectedTypes.includes( option.type ) } />
							</MenuItem>
						) ) }
					</MenuList>
				</PopoverBody>
			</Popover>
		</>
	);
};

type TypeFilterRowProps = {
	option: TypeFilterOption;
	checked: boolean;
};

const TypeFilterRow = ( { option: { label, count }, checked }: TypeFilterRowProps ) => (
	<Stack direction="row" alignItems="center" gap={ 0.5 } flex={ 1 }>
		<Checkbox
			size="small"
			checked={ checked }
			inputProps={ { 'aria-label': label } }
			sx={ {
				padding: 0,
				color: 'text.tertiary',
				'&.Mui-checked': {
					color: 'text.tertiary',
				},
			} }
		/>
		<Typography variant="caption" sx={ { color: 'text.secondary' } }>
			{ label }
		</Typography>
		<Chip size="tiny" sx={ { ml: 'auto' } } label={ count } />
	</Stack>
);
