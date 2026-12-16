import * as React from 'react';
import { useState } from 'react';
import { Button, Checkbox, FormControlLabel, Typography } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { AiAssistantIntro } from './ai-assistant-intro';
import { interpolateLinks } from './interpolate-links';
import { saveAngieConsent } from './save-angie-consent';

type AngieConsentPanelProps = {
	onConsented: () => void;
	onClose?: () => void;
	canSaveSiteConsent?: boolean;
};

const TERMS_URL = 'https://elementor.com/terms/angie-terms-conditions/';
const PRIVACY_URL = 'https://elementor.com/about/privacy/';

export function AngieConsentPanel( { onConsented, onClose, canSaveSiteConsent = true }: AngieConsentPanelProps ) {
	const [ agreedToTerms, setAgreedToTerms ] = useState( false );
	const [ isSubmitting, setIsSubmitting ] = useState( false );
	const [ hasError, setHasError ] = useState( false );

	const handleStartChat = async () => {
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
		<AiAssistantIntro
			title={ __( 'Meet your AI assistant', 'elementor' ) }
			description={ __(
				'Build pages, set up your design system, create custom widgets and manage your site, just by describing what you want.',
				'elementor'
			) }
			onClose={ onClose }
			agreement={
				<FormControlLabel
					sx={ { alignItems: 'flex-start', gap: 1, m: 0, textAlign: 'start' } }
					control={
						<Checkbox
							size="small"
							disableRipple
							sx={ { p: 0, '&:hover': { bgcolor: 'transparent' } } }
							checked={ agreedToTerms }
							onChange={ ( _e: React.ChangeEvent< HTMLInputElement >, checked: boolean ) =>
								setAgreedToTerms( checked )
							}
						/>
					}
					label={
						<Typography variant="body2">
							{ interpolateLinks(
								sprintf(
									// translators: %1$s is the Terms link, %2$s is the Privacy Policy link.
									__( 'I agree to the %1$s & %2$s', 'elementor' ),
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
			}
			action={
				<Button
					fullWidth
					variant="contained"
					color="accent"
					onClick={ handleStartChat }
					disabled={ isSubmitting || ! agreedToTerms }
				>
					{ __( 'Start chat', 'elementor' ) }
				</Button>
			}
			error={
				hasError && (
					<Typography variant="caption" color="error" role="alert">
						{ __( 'Something went wrong. Please try again.', 'elementor' ) }
					</Typography>
				)
			}
		/>
	);
}
