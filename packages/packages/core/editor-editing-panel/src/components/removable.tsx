import * as React from 'react';
import { useEffect, useRef } from 'react';
import { CompactMediaBar, ControlFormLabel, StyledToggleButton } from '@elementor/editor-controls';
import { type Control, type ElementControl } from '@elementor/editor-elements';
import { BanIcon, MinusIcon, PlusIcon } from '@elementor/icons';
import { IconButton, Stack, Tooltip } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

// Cancels the button's inner padding, so its icon lines up with the edge of the inputs.
const BUTTON_PADDING_OFFSET = '-5px';

const KEYBOARD_CLICK_DETAIL = 0;

// Compact media controls take the "None" choice as the last cell of their bar instead of a button beside it.
const CONTROL_TYPES_WITH_NONE_CELL: string[] = [ 'svg-media', 'image', 'video' ];
const COMPACT_CONTROL_VARIANT = 'compact';

// Tooltips open below the bar so they don't cover the control actions (dynamic tags) that float above it.
const CELL_TOOLTIP_PLACEMENT = 'bottom';

export type Removable = {
	label: string;
	isShown: boolean;
	onToggle: ( isKeyboard: boolean ) => void;
	shouldTakeFocus?: boolean;
	onFocusTaken?: () => void;
};

export function hasNoneCell( control: Control | ElementControl ): boolean {
	return (
		CONTROL_TYPES_WITH_NONE_CELL.includes( control.value.type ) &&
		control.value.props?.controlVariant === COMPACT_CONTROL_VARIANT
	);
}

export function RemovableButton( { label, isShown, onToggle, shouldTakeFocus = false, onFocusTaken }: Removable ) {
	const buttonRef = useTakeFocus< HTMLButtonElement >( shouldTakeFocus, onFocusTaken );
	const actionLabel = getRemovableActionLabel( isShown, label.toLowerCase() );
	const Icon = isShown ? MinusIcon : PlusIcon;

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

// The "None" choice of a compact media bar: pressed while the part is hidden, and toggles the part either way.
export function RemovableCell( { label, isShown, onToggle, shouldTakeFocus = false, onFocusTaken }: Removable ) {
	const buttonRef = useTakeFocus< HTMLButtonElement >( shouldTakeFocus, onFocusTaken );
	const actionLabel = getRemovableActionLabel( isShown, label.toLowerCase() );

	return (
		<Tooltip title={ actionLabel } placement={ CELL_TOOLTIP_PLACEMENT } disableFocusListener>
			<StyledToggleButton
				ref={ buttonRef }
				value="none"
				aria-label={ actionLabel }
				size="tiny"
				isPlaceholder={ false }
				selected={ ! isShown }
				onClick={ ( event: React.MouseEvent ) => onToggle( event.detail === KEYBOARD_CLICK_DETAIL ) }
			>
				<BanIcon fontSize="tiny" />
			</StyledToggleButton>
		</Tooltip>
	);
}

type RemovableRowProps = {
	removable: Removable;
	// The part's control, when known: a compact media control gets its "None" cell here instead of the button.
	control?: Control | ElementControl | null;
};

// A removable part's row without its control: the label and the control to show (or hide) the part.
export function RemovableRow( { removable, control }: RemovableRowProps ) {
	return (
		<Stack direction="row" alignItems="center" justifyContent="space-between" gap={ 2 }>
			<ControlFormLabel sx={ removable.isShown ? undefined : { color: 'text.tertiary' } }>
				{ removable.label }
			</ControlFormLabel>
			{ control && hasNoneCell( control ) ? (
				<CompactMediaBar role="group" aria-label={ removable.label } cells={ 1 }>
					<RemovableCell { ...removable } />
				</CompactMediaBar>
			) : (
				<RemovableButton { ...removable } />
			) }
		</Stack>
	);
}

function useTakeFocus< T extends HTMLElement >( shouldTakeFocus: boolean, onFocusTaken?: () => void ) {
	const ref = useRef< T >( null );
	const onFocusTakenRef = useRef( onFocusTaken );

	onFocusTakenRef.current = onFocusTaken;

	useEffect( () => {
		if ( shouldTakeFocus ) {
			ref.current?.focus();
			onFocusTakenRef.current?.();
		}
	}, [ shouldTakeFocus ] );

	return ref;
}

export function getRemovableActionLabel( isShown: boolean, label: string ): string {
	if ( isShown ) {
		/* translators: %s: Name of the widget part, e.g. "icon". */
		return sprintf( __( 'Hide %s', 'elementor' ), label );
	}

	/* translators: %s: Name of the widget part, e.g. "icon". */
	return sprintf( __( 'Show %s', 'elementor' ), label );
}

// The name of a hidden part's faint media preview, which shows the part again on click. It differs from the
// "None" cell's "Show {part}" so the two buttons of the bar stay apart for assistive tech and tests.
export function getRemovableRestoreLabel( label: string ): string {
	/* translators: %s: Name of the widget part, e.g. "icon". */
	return sprintf( __( 'Restore %s', 'elementor' ), label );
}
