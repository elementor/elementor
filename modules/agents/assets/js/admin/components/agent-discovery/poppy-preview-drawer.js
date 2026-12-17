import { useState } from 'react';
import Box from '@elementor/ui/Box';
import Button from '@elementor/ui/Button';
import CircularProgress from '@elementor/ui/CircularProgress';
import CloseButton from '@elementor/ui/CloseButton';
import Drawer from '@elementor/ui/Drawer';
import Link from '@elementor/ui/Link';
import Stack from '@elementor/ui/Stack';
import Typography from '@elementor/ui/Typography';
import { __ } from '@wordpress/i18n';
import PropTypes from 'prop-types';

import { DIALOG_Z_INDEX } from '../content-preview-dialog';

const JSON_INDENT = 2;
const DRAWER_WIDTH = 480;
const COPIED_FEEDBACK_MS = 2000;

const getFieldLegend = () => [
	{ field: 'protocol_version', description: __( 'The Poppy version this file follows.', 'elementor' ) },
	{ field: 'organization.name', description: __( 'Your site name, shown to the person’s assistant.', 'elementor' ) },
	{ field: 'organization.domain', description: __( 'The domain that serves this file.', 'elementor' ) },
	{ field: 'organization.logo_uri', description: __( 'Your site icon or logo, when one is available over HTTPS.', 'elementor' ) },
	{ field: 'web', description: __( 'Your website, which assistants can browse like any visitor.', 'elementor' ) },
	{ field: 'apis', description: __( 'Your site’s REST API description, when it is published.', 'elementor' ) },
];

export const PoppyPreviewDrawer = ( { poppy } ) => {
	const { closePreview, previewDocument, siteIdentityUrl } = poppy;
	const [ isCopied, setIsCopied ] = useState( false );
	const json = previewDocument ? JSON.stringify( previewDocument, null, JSON_INDENT ) : '';

	const copy = () => {
		navigator.clipboard.writeText( json ).then( () => {
			setIsCopied( true );
			setTimeout( () => setIsCopied( false ), COPIED_FEEDBACK_MS );
		} );
	};

	return (
		<Drawer
			open
			anchor="right"
			onClose={ closePreview }
			sx={ { zIndex: DIALOG_Z_INDEX } }
			PaperProps={ { sx: { width: DRAWER_WIDTH, maxWidth: '100%' } } }
		>
			<Stack spacing={ 3 } p={ 3 }>
				<Stack direction="row" alignItems="center" justifyContent="space-between">
					<Typography variant="h6">{ __( 'poppy.json preview', 'elementor' ) }</Typography>
					<CloseButton aria-label={ __( 'Close', 'elementor' ) } onClick={ closePreview } />
				</Stack>
				{ previewDocument ? (
					<Box
						component="pre"
						dir="ltr"
						m={ 0 }
						p={ 2 }
						bgcolor="grey.50"
						borderRadius={ 1 }
						sx={ { overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word' } }
					>
						{ json }
					</Box>
				) : (
					<Stack alignItems="center" p={ 3 }>
						<CircularProgress size={ 24 } />
					</Stack>
				) }
				<Stack direction="row" alignItems="center" flexWrap="wrap" gap={ 2 }>
					<Button size="small" color="secondary" variant="outlined" disabled={ ! previewDocument } onClick={ copy }>
						{ isCopied ? __( 'Copied', 'elementor' ) : __( 'Copy', 'elementor' ) }
					</Button>
					<Link href={ siteIdentityUrl } variant="body2">
						{ __( 'Edit site name and logo', 'elementor' ) }
					</Link>
				</Stack>
				<Stack spacing={ 1 }>
					<Typography variant="subtitle2">{ __( 'What each field means', 'elementor' ) }</Typography>
					{ getFieldLegend().map( ( { field, description } ) => (
						<Typography key={ field } variant="body2" color="text.secondary">
							<code>{ field }</code>
							{ ' — ' }
							{ description }
						</Typography>
					) ) }
				</Stack>
			</Stack>
		</Drawer>
	);
};

PoppyPreviewDrawer.propTypes = {
	poppy: PropTypes.shape( {
		closePreview: PropTypes.func.isRequired,
		previewDocument: PropTypes.object,
		siteIdentityUrl: PropTypes.string.isRequired,
	} ).isRequired,
};
