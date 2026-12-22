import * as React from 'react';
import { useEffect, useRef } from 'react';
import { ControlFormLabel } from '@elementor/editor-controls';
import { MinusIcon, PlusIcon } from '@elementor/icons';
import { IconButton, Stack, Tooltip } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

const ICON_EDGE_ALIGNMENT_OFFSET = '-5px';

const SHORT_FORM_PATTERN = /^\p{Lu}{2}/u;

const KEYBOARD_CLICK_DETAIL = 0;

type PartToggleButtonProps = {
	enabled: boolean;
	label: string;
	onToggle: ( isKeyboardActivation: boolean ) => void;
	shouldTakeFocus?: boolean;
	onFocus?: () => void;
};

export function PartToggleButton( { enabled, label, onToggle, shouldTakeFocus, onFocus }: PartToggleButtonProps ) {
	const buttonRef = useRef< HTMLButtonElement >( null );
	const actionLabel = getPartToggleActionLabel( enabled, label );
	const Icon = enabled ? MinusIcon : PlusIcon;

	useEffect( () => {
		if ( shouldTakeFocus ) {
			buttonRef.current?.focus();
		}
	}, [ shouldTakeFocus ] );

	return (
		<Tooltip title={ actionLabel } placement="top">
			<IconButton
				ref={ buttonRef }
				size="tiny"
				aria-label={ actionLabel }
				onClick={ ( event: React.MouseEvent ) => onToggle( event.detail === KEYBOARD_CLICK_DETAIL ) }
				onFocus={ onFocus }
				sx={ {
					marginInlineEnd: ICON_EDGE_ALIGNMENT_OFFSET,
					color: enabled ? 'text.tertiary' : 'text.secondary',
					'&:hover, &:focus-visible': { color: 'text.primary' },
				} }
			>
				<Icon fontSize="tiny" />
			</IconButton>
		</Tooltip>
	);
}

type PartToggleRowProps = {
	enabled: boolean;
	label: string;
	button: React.ReactNode;
};

export function PartToggleRow( { enabled, label, button }: PartToggleRowProps ) {
	return (
		<Stack direction="row" alignItems="center" justifyContent="space-between" gap={ 2 }>
			<ControlFormLabel sx={ enabled ? undefined : { color: 'text.tertiary' } }>{ label }</ControlFormLabel>
			{ button }
		</Stack>
	);
}

export function getPartToggleActionLabel( enabled: boolean, label: string ): string {
	const partName = toPartName( label );

	if ( enabled ) {
		/* translators: %s: Name of the widget part, e.g. "icon". */
		return sprintf( __( 'Hide %s', 'elementor' ), partName );
	}

	/* translators: %s: Name of the widget part, e.g. "icon". */
	return sprintf( __( 'Show %s', 'elementor' ), partName );
}

function toPartName( label: string ): string {
	if ( SHORT_FORM_PATTERN.test( label ) ) {
		return label;
	}

	return label.charAt( 0 ).toLocaleLowerCase() + label.slice( 1 );
}
