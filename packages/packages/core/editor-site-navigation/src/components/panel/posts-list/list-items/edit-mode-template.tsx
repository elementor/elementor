import * as React from 'react';
import { type FocusEvent, type FormEvent, type MutableRefObject, useRef, useState } from 'react';
import { XIcon } from '@elementor/icons';
import { Box, CircularProgress, IconButton, ListItem, ListItemText } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { usePostListContext } from '../../../../contexts/post-list-context';
import {
	contentPanelEditRowButtonSx,
	contentPanelEditRowInputSx,
	contentPanelListRowPaddingSx,
	contentPanelListRowTitleSx,
	getContentPanelEditRowIndicatorSx,
} from '../../content-panel-chrome';

type Props = {
	postTitle: string;
	isLoading: boolean;
	callback: ( inputValue: string ) => void;
	onDismiss?: () => void;
};

export default function EditModeTemplate( { postTitle, isLoading, callback, onDismiss }: Props ) {
	const { resetEditMode } = usePostListContext();
	const dismissEditMode = onDismiss ?? resetEditMode;
	const [ title, setTitle ] = useState( postTitle );
	const [ touched, setTouched ] = useState( false );
	const [ inputError, setInputError ] = useState< string | null >( null );
	const closeButton = useRef< HTMLButtonElement >();
	const hasSubmittedRef = useRef( false );

	const onBlur = ( e: FocusEvent ) => {
		if ( closeButton.current === e.relatedTarget ) {
			return;
		}

		if ( ! touched ) {
			dismissEditMode();
			return;
		}

		runCallback();
	};

	const onFormSubmit = ( e: FormEvent< HTMLFormElement > ) => {
		e.preventDefault();
		runCallback();
	};

	const validateInput = ( input: string ) => {
		return input.trim() !== '';
	};

	const runCallback = () => {
		if ( hasSubmittedRef.current || isLoading ) {
			return;
		}

		if ( ! validateInput( title ) ) {
			return;
		}

		hasSubmittedRef.current = true;
		callback( title );
	};

	const onChange = ( e: React.ChangeEvent< HTMLInputElement > ) => {
		if ( ! touched ) {
			setTouched( true );
		}
		const value = e.target.value;
		if ( ! validateInput( value ) ) {
			setInputError( __( 'Name is required', 'elementor' ) );
		} else {
			setInputError( null );
		}

		setTitle( value );
	};

	return (
		<>
			<ListItem
				disablePadding
				sx={ contentPanelListRowPaddingSx }
				secondaryAction={
					<CloseButton isLoading={ isLoading } closeButton={ closeButton } onDismiss={ dismissEditMode } />
				}
			>
				<Box
					component="form"
					onSubmit={ onFormSubmit }
					sx={ { ...contentPanelEditRowButtonSx, display: 'flex', width: '100%' } }
				>
					<Box sx={ getContentPanelEditRowIndicatorSx( !! inputError ) }>
						<Box
							autoFocus // eslint-disable-line jsx-a11y/no-autofocus
							aria-invalid={ !! inputError }
							aria-label={ __( 'Name', 'elementor' ) }
							component="input"
							disabled={ isLoading }
							onBlur={ onBlur }
							onChange={ onChange }
							sx={ contentPanelEditRowInputSx }
							type="text"
							value={ title }
						/>
					</Box>
				</Box>
			</ListItem>
			{ inputError && (
				<ListItem disablePadding sx={ contentPanelListRowPaddingSx }>
					<ListItemText sx={ { color: 'error.main', ...contentPanelListRowTitleSx } }>
						{ inputError }
					</ListItemText>
				</ListItem>
			) }
		</>
	);
}

type CloseButtonProps = {
	isLoading: boolean;
	closeButton: MutableRefObject< HTMLButtonElement | undefined >;
	onDismiss: () => void;
};

function CloseButton( { isLoading, closeButton, onDismiss }: CloseButtonProps ) {
	return (
		<IconButton size="tiny" color="secondary" onClick={ onDismiss } ref={ closeButton } disabled={ isLoading }>
			{ isLoading ? <CircularProgress size="1rem" /> : <XIcon fontSize="tiny" /> }
		</IconButton>
	);
}
