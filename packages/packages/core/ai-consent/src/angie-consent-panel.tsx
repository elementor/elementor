import * as React from 'react';
import { useState } from 'react';
import { AngieIcon } from '@elementor/icons';
import { Box, Button, Checkbox, Fade, FormControlLabel, Stack, Typography } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { interpolateLinks } from './interpolate-links';
import { saveAngieConsent } from './save-angie-consent';

type AngieConsentPanelProps = {
	onConsented: () => void;
	canSaveSiteConsent?: boolean;
};

const TERMS_URL = 'https://elementor.com/terms/angie-terms-conditions/';
const PRIVACY_URL = 'https://elementor.com/about/privacy/';
const ICON_BADGE_SIZE = 56;

export function AngieConsentPanel( { onConsented, canSaveSiteConsent = true }: AngieConsentPanelProps ) {
	const [ agreedToTerms, setAgreedToTerms ] = useState( false );
	const [ isSubmitting, setIsSubmitting ] = useState( false );
	const [ hasError, setHasError ] = useState( false );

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

	return (
		<Fade in timeout={ 400 }>
			<Stack height="100%" justifyContent="space-between" p={ 3 } gap={ 3 }>
				<Stack flex={ 1 } justifyContent="center" alignItems="center" textAlign="center" gap={ 2 }>
					<Box
						sx={ {
							width: ICON_BADGE_SIZE,
							height: ICON_BADGE_SIZE,
							borderRadius: '50%',
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'center',
							bgcolor: 'accent.light',
							color: 'accent.contrastText',
						} }
					>
						<AngieIcon fontSize="large" />
					</Box>
					<Typography variant="h6" fontWeight={ 600 }>
						{ __( 'Pages, layouts, widgets and more', 'elementor' ) }
					</Typography>
					<Typography variant="body2" color="text.secondary">
						{ __(
							'Ask AI to build pages, layouts, widgets, and more directly in Elementor.',
							'elementor'
						) }
					</Typography>
				</Stack>
				<Stack gap={ 1.5 }>
					<FormControlLabel
						sx={ { alignItems: 'flex-start', m: 0 } }
						control={
							<Checkbox
								size="small"
								sx={ { pt: 0 } }
								checked={ agreedToTerms }
								onChange={ ( _e: React.ChangeEvent< HTMLInputElement >, checked: boolean ) =>
									setAgreedToTerms( checked )
								}
							/>
						}
						label={
							<Typography variant="caption" color="text.secondary">
								{ interpolateLinks(
									sprintf(
										// translators: %1$s is the Terms link, %2$s is the Privacy Policy link.
										__( 'By continuing, you agree to our %1$s & %2$s.', 'elementor' ),
										'{{terms}}',
										'{{privacy}}'
									),
									{
										terms: { label: __( 'Terms', 'elementor' ), href: TERMS_URL },
										privacy: { label: __( 'Privacy Policy', 'elementor' ), href: PRIVACY_URL },
									}
								) }
							</Typography>
						}
					/>
					{ hasError && (
						<Typography variant="caption" color="error" role="alert">
							{ __( 'Something went wrong. Please try again.', 'elementor' ) }
						</Typography>
					) }
					<Button
						fullWidth
						variant="contained"
						color="accent"
						onClick={ handleContinue }
						disabled={ isSubmitting || ! agreedToTerms }
					>
						{ __( 'Continue', 'elementor' ) }
					</Button>
				</Stack>
			</Stack>
		</Fade>
	);
}
