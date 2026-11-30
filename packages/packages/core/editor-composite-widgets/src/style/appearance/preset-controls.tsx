import * as React from 'react';
import { ToggleButtonGroupUi } from '@elementor/editor-controls';
import { MenuListItem } from '@elementor/editor-ui';
import { Select, type SelectChangeEvent } from '@elementor/ui';

import { usePreset } from './preset-context';

export function PresetToggle() {
	const { preset, activeOptionId, apply } = usePreset();

	const items = preset.options.map( ( { id, label } ) => ( {
		value: id,
		label,
		renderContent: () => label,
	} ) );

	return (
		<ToggleButtonGroupUi< string | null >
			items={ items }
			value={ activeOptionId }
			onChange={ ( optionId ) => optionId && apply( optionId ) }
			exclusive
			fullWidth
		/>
	);
}

export function PresetSelect() {
	const { preset, activeOptionId, apply } = usePreset();

	return (
		<Select
			size="tiny"
			fullWidth
			SelectDisplayProps={ { 'aria-label': preset.label } }
			value={ activeOptionId }
			onChange={ ( event: SelectChangeEvent< string > ) => apply( event.target.value ) }
		>
			{ preset.options.map( ( { id, label } ) => (
				<MenuListItem key={ id } value={ id }>
					{ label }
				</MenuListItem>
			) ) }
		</Select>
	);
}
