import * as React from 'react';
import { useState } from 'react';
import { XIcon } from '@elementor/icons';
import {
	Button,
	Checkbox,
	Dialog,
	DialogContent,
	FormControlLabel,
	IconButton,
	Image,
	Stack,
	ThemeProvider,
	Typography,
} from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { interpolateLinks } from './interpolate-links';
import { saveAngieConsent } from './save-angie-consent';

type ConsentModalProps = {
	open: boolean;
	title: React.ReactNode;
	description: React.ReactNode;
	imageUrl?: string;
	canSaveSiteConsent?: boolean;
	colorScheme?: React.ComponentProps< typeof ThemeProvider >[ 'colorScheme' ];
	palette?: React.ComponentProps< typeof ThemeProvider >[ 'palette' ];
	onClose: () => void;
	onConsented: () => void;
};

const TERMS_URL = 'https://elementor.com/terms/angie-terms-conditions/';
const PRIVACY_URL = 'https://elementor.com/about/privacy/';

export function ConsentModal( {
	open,
	title,
	description,
	imageUrl,
	canSaveSiteConsent = true,
	colorScheme = 'light',
	palette = 'unstable',
	onClose,
	onConsented,
}: ConsentModalProps ) {
	const [ agreedToTerms, setAgreedToTerms ] = useState( false );
	const [ isSubmitting, setIsSubmitting ] = useState( false );
	const [ hasError, setHasError ] = useState( false );

	const handleClose = () => {
		if ( isSubmitting ) {
			return;
		}

		onClose();
	};

	const handleContinue = async () => {
		setIsSubmitting( true );
		setHasError( false );

		try {
			await saveAngieConsent( { saveSiteConsent: canSaveSiteConsent } );
			onConsented();
		} catch {
			setIsSubmitting( false );
			setHasError( true );
		}
	};

	const content = (
		<Stack justifyContent="space-between" p={ 4 } sx={ { flex: 1 } }>
			<Stack gap={ 2.5 } justifyContent="center" sx={ { flex: 1, paddingInlineEnd: 2.5 } }>
				<Typography variant="h4" fontWeight={ 600 } color="text.secondary">
					{ title }
				</Typography>
				<Typography variant="body2" fontWeight={ 500 }>
					{ description }
				</Typography>
				<FormControlLabel
					control={
						<Checkbox
							size="small"
							checked={ agreedToTerms }
							onChange={ ( _e: React.ChangeEvent< HTMLInputElement >, checked: boolean ) =>
								setAgreedToTerms( checked )
							}
						/>
					}
					label={
						<Typography variant="body2" color="text.secondary">
							{ interpolateLinks(
								sprintf(
									// translators: %1$s is the Terms link, %2$s is the Privacy Policy link.
									__( 'By continuing, you agree to our %1$s & %2$s.', 'elementor' ),
									'{{terms}}',
									'{{privacy}}'
								),
								{
									terms: {
										label: __( 'Terms', 'elementor' ),
										href: TERMS_URL,
									},
									privacy: {
										label: __( 'Privacy Policy', 'elementor' ),
										href: PRIVACY_URL,
									},
								}
							) }
						</Typography>
					}
				/>
				{ hasError && (
					<Typography variant="body2" color="error" role="alert">
						{ __( 'Something went wrong. Please try again.', 'elementor' ) }
					</Typography>
				) }
			</Stack>
			<Stack direction="row" justifyContent="flex-end">
				<Button
					variant="contained"
					color="accent"
					onClick={ handleContinue }
					disabled={ isSubmitting || ! agreedToTerms }
				>
					{ __( 'Continue', 'elementor' ) }
				</Button>
			</Stack>
		</Stack>
	);

	return (
		<ThemeProvider colorScheme={ colorScheme } palette={ palette }>
			<Dialog fullWidth maxWidth={ imageUrl ? 'md' : 'xs' } open={ open } onClose={ handleClose }>
				<IconButton
					aria-label={ __( 'Close', 'elementor' ) }
					onClick={ handleClose }
					sx={ {
						position: 'absolute',
						right: 8,
						top: 8,
						zIndex: 1,
					} }
				>
					<XIcon />
				</IconButton>
				<DialogContent sx={ { p: 0, overflow: 'hidden' } }>
					{ imageUrl ? (
						<Stack direction="row" sx={ { height: 400 } }>
							<Image
								sx={ {
									height: '100%',
									aspectRatio: '1 / 1',
									objectFit: 'cover',
									objectPosition: 'right center',
								} }
								src={ imageUrl }
							/>
							{ content }
						</Stack>
					) : (
						content
					) }
				</DialogContent>
			</Dialog>
		</ThemeProvider>
	);
}
