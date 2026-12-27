import * as React from 'react';
import { useEffect, useRef } from 'react';
import { ControlFormLabel } from '@elementor/editor-controls';
import { MinusIcon, PlusIcon } from '@elementor/icons';
import { IconButton, Stack, Tooltip } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

// Cancels the button's inner padding, so its icon lines up with the edge of the inputs.
const BUTTON_PADDING_OFFSET = '-5px';

const KEYBOARD_CLICK_DETAIL = 0;

export type Removable = {
	label: string;
	isShown: boolean;
	onToggle: ( isKeyboard: boolean ) => void;
	shouldTakeFocus?: boolean;
	onFocusTaken?: () => void;
};

export function RemovableButton( { label, isShown, onToggle, shouldTakeFocus = false, onFocusTaken }: Removable ) {
	const buttonRef = useRef< HTMLButtonElement >( null );
	const onFocusTakenRef = useRef( onFocusTaken );
	const actionLabel = getActionLabel( isShown, label.toLowerCase() );
	const Icon = isShown ? MinusIcon : PlusIcon;

	onFocusTakenRef.current = onFocusTaken;

	useEffect( () => {
		if ( shouldTakeFocus ) {
			buttonRef.current?.focus();
			onFocusTakenRef.current?.();
		}
	}, [ shouldTakeFocus ] );

	return (
		<Tooltip title={ actionLabel } placement="top">
			<IconButton
				ref={ buttonRef }
				size="tiny"
				aria-label={ actionLabel }
				onClick={ ( event: React.MouseEvent ) => onToggle( event.detail === KEYBOARD_CLICK_DETAIL ) }
				sx={ {
					marginInlineEnd: BUTTON_PADDING_OFFSET,
					color: isShown ? 'text.tertiary' : 'text.secondary',
					'&:hover, &:focus-visible': { color: 'text.primary' },
				} }
			>
				<Icon fontSize="tiny" />
			</IconButton>
		</Tooltip>
	);
}

export function RemovableRow( { removable }: { removable: Removable } ) {
	return (
		<Stack direction="row" alignItems="center" justifyContent="space-between" gap={ 2 }>
			<ControlFormLabel sx={ removable.isShown ? undefined : { color: 'text.tertiary' } }>
				{ removable.label }
			</ControlFormLabel>
			<RemovableButton { ...removable } />
		</Stack>
	);
}

function getActionLabel( isShown: boolean, label: string ): string {
	if ( isShown ) {
		/* translators: %s: Name of the widget part, e.g. "icon". */
		return sprintf( __( 'Hide %s', 'elementor' ), label );
	}

	/* translators: %s: Name of the widget part, e.g. "icon". */
	return sprintf( __( 'Show %s', 'elementor' ), label );
}
