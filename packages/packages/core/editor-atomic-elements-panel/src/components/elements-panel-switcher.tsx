import * as React from 'react';
import { useEffect, useRef } from 'react';
import {
	ELEMENTS_PANEL_SELECTION,
	type ElementsPanelSelection,
	setElementsPanelSelection,
} from '@elementor/editor-elements-panel';
import { __privateOpenRoute as openRoute } from '@elementor/editor-v1-adapters';
import { AtomIcon } from '@elementor/icons';
import {
	Box,
	ToggleButton,
	ToggleButtonGroup,
	type ToggleButtonProps,
	Tooltip,
	type TooltipProps,
	useTheme,
} from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { LEGACY_ELEMENTS_ROUTE } from '../consts';
import { trackPanelSwitched } from '../utils/tracking';

export type ElementsPanelSwitcherProps = {
	value: ElementsPanelSelection;
	isBlocked: boolean;
	open: () => Promise< void >;
};

const ICON_SIZE = 16;
const FOCUS_HANDOFF_TTL_MS = 1000;

// The switcher is rendered by two different trees (the atomic panel header and the legacy panel header), so a switch
// unmounts the clicked button and mounts a new one. This hands keyboard focus over to the new instance.
let pendingFocus: { value: ElementsPanelSelection; at: number } | null = null;

export function ElementsPanelSwitcher( { value, isBlocked, open }: ElementsPanelSwitcherProps ) {
	const isRtl = 'rtl' === useTheme().direction;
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
		if ( ! next || next === value || isBlocked ) {
			return;
		}

		const group = groupRef.current;

		if ( group?.contains( group.ownerDocument.activeElement ) ) {
			pendingFocus = { value: next, at: Date.now() };
		}

		setElementsPanelSelection( next );
		trackPanelSwitched( value, next );

		if ( next === ELEMENTS_PANEL_SELECTION.ATOMIC ) {
			await open();
			return;
		}

		// Panel `close()` re-selects the previously selected element, which would replace the legacy list.
		await openRoute( LEGACY_ELEMENTS_ROUTE );
	};

	return (
		<ToggleButtonGroup
			ref={ groupRef }
			// Read by `PanelElementsLayoutView.focusSearch()` (assets/dev/js/editor/regions/panel/pages/elements/elements.js)
			// so the legacy panel doesn't steal the focus from the switcher. Keep both in sync when renaming.
			data-elements-panel-switcher
			exclusive
			value={ value }
			onChange={ onChange }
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
						backgroundColor: 'background.default',
						borderRadius: '6px',
						boxShadow: '0px 1px 3px rgba(0, 0, 0, 0.12)',
					},
					'&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
				},
			} }
		>
			<SwitcherOption
				value={ ELEMENTS_PANEL_SELECTION.ATOMIC }
				title={ __( 'Atomic', 'elementor' ) }
				tooltipPlacement={ isRtl ? 'right' : 'left' }
				data-guided-tour="atomic-elements-switch"
				aria-label={ __( 'Atomic elements panel', 'elementor' ) }
			>
				<AtomIcon sx={ { fontSize: ICON_SIZE } } />
			</SwitcherOption>
			<SwitcherOption
				value={ ELEMENTS_PANEL_SELECTION.NON_ATOMIC }
				title={ __( 'Classic', 'elementor' ) }
				tooltipPlacement={ isRtl ? 'left' : 'right' }
				data-guided-tour="legacy-elements-switch"
				aria-label={ __( 'Legacy elements panel', 'elementor' ) }
			>
				<i className="eicon-widgets-fill" aria-hidden="true" style={ { fontSize: ICON_SIZE } } />
			</SwitcherOption>
		</ToggleButtonGroup>
	);
}

type SwitcherOptionProps = ToggleButtonProps & {
	title: string;
	tooltipPlacement: TooltipProps[ 'placement' ];
};

// `ToggleButtonGroup` clones its direct children to inject `selected`, `onChange`, `disabled` and the grouped class
// name, so the tooltip has to live inside the option and pass everything through to the button.
// Each tooltip opens away from the switcher, so it covers neither the other option nor the panel below.
function SwitcherOption( { title, tooltipPlacement, ...props }: SwitcherOptionProps ) {
	return (
		<Tooltip title={ title } placement={ tooltipPlacement }>
			{ /* A disabled button fires no events, so the tooltip listens on a wrapper. @see https://mui.com/material-ui/react-tooltip/#disabled-elements */ }
			<Box component="span" sx={ { display: 'inline-flex' } }>
				<ToggleButton { ...props } />
			</Box>
		</Tooltip>
	);
}
