import * as React from 'react';
import {
	ELEMENTS_PANEL_SELECTION,
	type ElementsPanelSelection,
	setElementsPanelSelection,
} from '@elementor/editor-elements-panel';
import { __privateOpenRoute as openRoute } from '@elementor/editor-v1-adapters';
import { AtomIcon } from '@elementor/icons';
import { ToggleButton, ToggleButtonGroup } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { LEGACY_ELEMENTS_ROUTE } from '../consts';
import { useIsDragging } from '../hooks/use-is-dragging';
import { LegacyElementsIcon } from './legacy-elements-icon';

export type ElementsPanelSwitcherProps = {
	value: ElementsPanelSelection;
	isBlocked: boolean;
	open: () => Promise< void >;
};

const ICON_SIZE = 16;

export function ElementsPanelSwitcher( { value, isBlocked, open }: ElementsPanelSwitcherProps ) {
	const isDragging = useIsDragging();

	const onChange = async ( _: React.MouseEvent, next: ElementsPanelSelection | null ) => {
		if ( ! next || next === value || isDragging || isBlocked ) {
			return;
		}

		setElementsPanelSelection( next );

		if ( next === ELEMENTS_PANEL_SELECTION.ATOMIC ) {
			await open();
			return;
		}

		// Panel `close()` re-selects the previously selected element, which would replace the legacy list.
		await openRoute( LEGACY_ELEMENTS_ROUTE );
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
				<LegacyElementsIcon sx={ { fontSize: ICON_SIZE } } />
			</ToggleButton>
		</ToggleButtonGroup>
	);
}
