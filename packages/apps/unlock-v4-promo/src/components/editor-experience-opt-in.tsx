import * as React from 'react';
import { useCallback } from 'react';
import { getCurrentUser } from '@elementor/editor-current-user';
import { notify } from '@elementor/editor-notifications';
import { httpService } from '@elementor/http-client';
import { alpha, Box, Button, CloseButton, type Theme, ThemeProvider, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useEditorExperienceSuppressedMessage } from '../hooks/use-editor-experience-suppressed-message';

const DEFAULT_PALETTE = 'default';
const SURFACE_OPACITY = 0.1;

export function EditorExperienceOptIn() {
	const [ suppressed, dismiss ] = useEditorExperienceSuppressedMessage();
	const isAdmin = getCurrentUser()?.capabilities?.includes( 'manage_options' );

	const activate = useCallback( async () => {
		try {
			const response = await httpService().post( 'elementor/v1/operations/opt-in-editor-experience' );

			if ( response.data.success ) {
				window.location.reload();
			}
		} catch {
			notify( {
				type: 'error',
				message: __( 'Failed to activate the new Editor experience', 'elementor' ),
				id: 'editor-experience-opt-in-error',
			} );
		}
	}, [] );

	if ( suppressed || ! isAdmin ) {
		return null;
	}

	return (
		<ThemeProvider palette={ DEFAULT_PALETTE }>
			<Box
				data-testid="e-editor-experience-opt-in"
				sx={ ( theme: Theme ) => ( {
					position: 'relative',
					mx: 2,
					mb: 2,
					p: 2,
					borderRadius: 1,
					bgcolor: alpha( theme.palette.primary.light, SURFACE_OPACITY ),
				} ) }
			>
				<CloseButton
					slotProps={ { icon: { fontSize: 'small' } } }
					onClick={ dismiss }
					sx={ { position: 'absolute', top: 8, insetInlineEnd: 8 } }
				/>
				<Typography
					variant="subtitle1"
					color="text.primary"
					sx={ { '&&': { typography: 'AlertTitle', fontWeight: 'bold' }, pe: 4 } }
				>
					{ __( 'Try the new Editor experience', 'elementor' ) }
				</Typography>
				<Typography variant="body2" color="text.secondary" sx={ { mt: 1 } }>
					{ __(
						'Explore the updated Editor workspace with a new sidebar, faster navigation, and a more intuitive way to build with Atomic Elements and AI workflows.',
						'elementor'
					) }
					<br />
					{ __( 'Switch back anytime.', 'elementor' ) }
				</Typography>
				<Button
					variant="text"
					size="small"
					onClick={ activate }
					sx={ { mt: 2, p: 0, minWidth: 0, color: 'primary.__unstableAccessibleMain', fontWeight: 'bold' } }
				>
					{ __( 'Try it out →', 'elementor' ) }
				</Button>
			</Box>
		</ThemeProvider>
	);
}
