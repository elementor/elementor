import * as React from 'react';
import { useEffect, useRef } from 'react';
import {
	ELEMENTS_PANEL_SELECTION,
	type ElementsPanelSelection,
	setElementsPanelSelection,
} from '@elementor/editor-elements-panel';
import { type CloseOptions } from '@elementor/editor-panels';
import { AtomIcon, WidgetsGridIcon } from '@elementor/icons';
import { ToggleButton, ToggleButtonGroup } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useIsDragging } from '../hooks/use-is-dragging';

export type ElementsPanelSwitcherProps = {
	value: ElementsPanelSelection;
	isBlocked: boolean;
	open: () => Promise< void >;
	close: ( options?: CloseOptions ) => Promise< void >;
};

const ICON_SIZE = 16;
const FOCUS_HANDOFF_TTL_MS = 1000;

// The switcher is rendered by two different trees (the atomic panel header and the legacy panel header), so a switch
// unmounts the clicked button and mounts a new one. This hands keyboard focus over to the new instance.
let pendingFocus: { value: ElementsPanelSelection; at: number } | null = null;

export function ElementsPanelSwitcher( { value, isBlocked, open, close }: ElementsPanelSwitcherProps ) {
	const isDragging = useIsDragging();
	const groupRef = useRef< HTMLDivElement >( null );

	useEffect( () => {
		if ( ! pendingFocus ) {
			return;
		}

		const { value: pendingValue, at } = pendingFocus;

		if ( Date.now() - at > FOCUS_HANDOFF_TTL_MS ) {
			pendingFocus = null;

			return;
		}

		if ( pendingValue !== value ) {
			return;
		}

		pendingFocus = null;

		groupRef.current?.querySelector< HTMLElement >( `button[value="${ value }"]` )?.focus();
	}, [ value ] );

	const onChange = async ( _: React.MouseEvent, next: ElementsPanelSelection | null ) => {
		if ( ! next || next === value || isDragging || isBlocked ) {
			return;
		}

		const group = groupRef.current;

		if ( group?.contains( group.ownerDocument.activeElement ) ) {
			pendingFocus = { value: next, at: Date.now() };
		}

		setElementsPanelSelection( next );

		// Closing for the legacy panel must not re-select the previous element, that would open its editing panel.
		await ( next === ELEMENTS_PANEL_SELECTION.ATOMIC ? open() : close( { restoreSelection: false } ) );
	};

	return (
		<ToggleButtonGroup
			ref={ groupRef }
			data-elements-panel-switcher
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
				aria-label={ __( 'Atomic elements panel', 'elementor' ) }
			>
				<AtomIcon sx={ { fontSize: ICON_SIZE } } />
			</ToggleButton>
			<ToggleButton
				value={ ELEMENTS_PANEL_SELECTION.NON_ATOMIC }
				aria-label={ __( 'Legacy elements panel', 'elementor' ) }
			>
				<WidgetsGridIcon sx={ { fontSize: ICON_SIZE } } />
			</ToggleButton>
		</ToggleButtonGroup>
	);
}
