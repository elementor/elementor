import * as React from 'react';
import { forwardRef } from 'react';
import { type PropValue } from '@elementor/editor-props';
import { TextField, type TextFieldProps } from '@elementor/ui';

type Props = {
	type: string;
	value: PropValue;
	focused?: boolean;
	onChange: ( value: string ) => void;
	onKeyUp?: ( event: React.KeyboardEvent< HTMLInputElement > ) => void;
	onKeyDown?: ( event: React.KeyboardEvent< HTMLInputElement > ) => void;
	InputProps: TextFieldProps[ 'InputProps' ] & {
		endAdornment: React.JSX.Element;
	};
};

export const SizeInput = forwardRef(
	( { value, onChange, onKeyUp, onKeyDown, type, InputProps, focused }: Props, ref ) => {
		const getCursorStyle = () => ( {
			input: { cursor: InputProps.readOnly ? 'default !important' : undefined },
		} );

		return (
			<TextField
				ref={ ref }
				size="tiny"
				type={ type }
				fullWidth
				value={ value ?? '' }
				onKeyUp={ onKeyUp }
				onKeyDown={ onKeyDown }
				onChange={ ( e: React.ChangeEvent< HTMLInputElement > ) => onChange( e.target.value ) }
				InputProps={ InputProps }
				sx={ getCursorStyle() }
				focused={ focused }
			/>
		);
	}
);
