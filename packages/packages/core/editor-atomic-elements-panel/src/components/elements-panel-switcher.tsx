import * as React from 'react';
import {
	ELEMENTS_PANEL_SELECTION,
	type ElementsPanelSelection,
	setElementsPanelSelection,
} from '@elementor/editor-elements-panel';
import { AtomIcon, WidgetsGridIcon } from '@elementor/icons';
import { ToggleButton, ToggleButtonGroup } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useIsDragging } from '../hooks/use-is-dragging';

export type ElementsPanelSwitcherProps = {
	value: ElementsPanelSelection;
	isBlocked: boolean;
	open: () => Promise< void >;
	close: () => Promise< void >;
};

const ICON_SIZE = 16;

export function ElementsPanelSwitcher( { value, isBlocked, open, close }: ElementsPanelSwitcherProps ) {
	const isDragging = useIsDragging();

	const onChange = async ( _: React.MouseEvent, next: ElementsPanelSelection | null ) => {
		if ( ! next || next === value || isDragging || isBlocked ) {
			return;
		}

		setElementsPanelSelection( next );

		await ( next === ELEMENTS_PANEL_SELECTION.ATOMIC ? open() : close() );
	};

	return (
		<ToggleButtonGroup
			exclusive
			value={ value }
			onChange={ onChange }
			disabled={ isDragging }
			aria-label={ __( 'Elements panel', 'elementor' ) }
			sx={ {
				p: '3px',
				gap: 0,
				borderRadius: 1,
				backgroundColor: 'action.selected',
				'& .MuiToggleButtonGroup-grouped': {
					m: 0,
					border: 0,
					height: 24,
					px: 1,
					width: 55.5,
					minWidth: 0,
					borderRadius: '4px',
					color: 'text.primary',
					'&.Mui-selected, &.Mui-selected:hover': {
						backgroundColor: 'common.white',
						borderRadius: '6px',
						boxShadow: '0px 1px 3px rgba(0, 0, 0, 0.12)',
					},
					'&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
					'&.Mui-disabled': { color: 'action.disabled', border: 0 },
				},
			} }
		>
			<ToggleButton
				value={ ELEMENTS_PANEL_SELECTION.ATOMIC }
				data-guided-tour="atomic-elements-switch"
				aria-label={ __( 'Atomic elements panel', 'elementor' ) }
			>
				<AtomIcon sx={ { fontSize: ICON_SIZE } } />
			</ToggleButton>
			<ToggleButton
				value={ ELEMENTS_PANEL_SELECTION.NON_ATOMIC }
				data-guided-tour="legacy-elements-switch"
				aria-label={ __( 'Legacy elements panel', 'elementor' ) }
			>
				<WidgetsGridIcon sx={ { fontSize: ICON_SIZE } } />
			</ToggleButton>
		</ToggleButtonGroup>
	);
}
