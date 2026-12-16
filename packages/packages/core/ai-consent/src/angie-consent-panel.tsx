import * as React from 'react';
import { useState } from 'react';
import { ArrowUpIcon } from '@elementor/icons';
import { Box, Button, Checkbox, Fade, FormControlLabel, Stack, Typography } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { AngieTopBar } from './angie-top-bar';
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
		<Fade in timeout={ 400 }>
			<Stack height="100%" bgcolor="background.paper">
				<AngieTopBar onClose={ onClose } />
				<Stack flex={ 1 } px={ 2 } pt={ 3 } gap={ 2 } sx={ { overflowY: 'auto' } }>
					<Typography variant="h4">{ __( "Hey, It's Angie", 'elementor' ) }</Typography>
					<Stack gap={ 1 }>
						<Typography variant="subtitle1" fontWeight={ 600 }>
							{ __( 'Before we start', 'elementor' ) }
						</Typography>
						<Typography variant="body1" color="text.secondary">
							{ __(
								'Angie is an AI assistant. To provide and improve this service, your conversation is stored by our service providers and may be reviewed by our team.',
								'elementor'
							) }
						</Typography>
					</Stack>
					<Box border={ 1 } borderColor="divider" borderRadius={ 1 } bgcolor="action.hover" p={ 1.5 }>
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
								<Typography variant="body2">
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
					</Box>
					{ hasError && (
						<Typography variant="caption" color="error" role="alert">
							{ __( 'Something went wrong. Please try again.', 'elementor' ) }
						</Typography>
					) }
					<Button
						fullWidth
						size="large"
						variant="contained"
						color="accent"
						onClick={ handleStartChat }
						disabled={ isSubmitting || ! agreedToTerms }
					>
						{ __( 'Start chat', 'elementor' ) }
					</Button>
				</Stack>
				<Stack px={ 2 } pt={ 2 } pb={ 1 } gap={ 1 }>
					<Stack
						direction="row"
						alignItems="center"
						justifyContent="space-between"
						border={ 1 }
						borderColor="divider"
						borderRadius={ 1 }
						px={ 1.5 }
						py={ 1 }
						aria-disabled
					>
						<Typography variant="body2" color="text.disabled">
							{ __( 'Ask Angie to…', 'elementor' ) }
						</Typography>
						<ArrowUpIcon fontSize="small" color="disabled" />
					</Stack>
					<Typography variant="caption" color="text.disabled" textAlign="center">
						{ __( 'Angie can make mistakes - verify results', 'elementor' ) }
					</Typography>
				</Stack>
			</Stack>
		</Fade>
	);
}
