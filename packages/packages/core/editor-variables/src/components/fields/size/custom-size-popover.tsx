import { type RefObject, useEffect, useRef } from 'react';
import * as React from 'react';
import { PopoverHeader } from '@elementor/editor-ui';
import { MathFunctionIcon } from '@elementor/icons';
import { bindPopover, Popover, type PopupState, TextField } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

type Props = {
	popupState: PopupState;
	anchorRef: RefObject< HTMLElement | null >;
	value: string;
	onChange: ( value: string ) => void;
};

const SIZE = 'tiny';

export const CustomSizePopover = ( { popupState, value, onChange, anchorRef }: Props ) => {
	const inputRef = useRef< HTMLInputElement >( null );

	const handleClose = () => {
		popupState.close();
	};

	useEffect( () => {
		focusInput();
	}, [] );

	const focusInput = () =>
		requestAnimationFrame( () => {
			if ( inputRef.current ) {
				inputRef.current.focus();
			}
		} );

	return (
		<Popover
			slotProps={ {
				paper: {
					sx: {
						minWidth: '250px',
						width: anchorRef.current?.offsetWidth + 'px',
						borderRadius: 2,
					},
				},
			} }
			anchorOrigin={ { vertical: 'bottom', horizontal: 'center' } }
			transformOrigin={ { vertical: 'top', horizontal: 'center' } }
			{ ...bindPopover( popupState ) }
			onClose={ handleClose }
		>
			<PopoverHeader
				title={ __( 'CSS function', 'elementor' ) }
				onClose={ handleClose }
				icon={ <MathFunctionIcon fontSize={ SIZE } /> }
			/>
			<TextField
				value={ value ?? '' }
				onChange={ ( e: React.ChangeEvent< HTMLInputElement > ) => onChange( e.target.value ) }
				size="tiny"
				type="text"
				fullWidth
				inputProps={ {
					ref: inputRef,
					onKeyDown: ( event: React.KeyboardEvent< HTMLInputElement > ) => {
						if ( event.key === 'Enter' ) {
							event.preventDefault();
							handleClose();
						}
					},
				} }
				sx={ { pt: 0, pr: 1.5, pb: 1.5, pl: 1.5 } }
			/>
		</Popover>
	);
};
