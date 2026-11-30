import * as React from 'react';
import { notify } from '@elementor/editor-notifications';
import { XIcon } from '@elementor/icons';
import {
	Box,
	Button,
	Dialog,
	DialogActions,
	DialogContent,
	IconButton,
	Image,
	Stack,
	Typography,
} from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type CreativeIdea } from '../types/creative-idea';
import { copyCreativePrompt } from '../utils/copy-creative-prompt';
import { openCreativeInAngie } from '../utils/open-creative-in-angie';

const PREVIEW_MAX_HEIGHT = 200;

type CreativeIdeaDialogProps = {
	idea: CreativeIdea | null;
	onClose: () => void;
};

export function CreativeIdeaDialog( { idea, onClose }: CreativeIdeaDialogProps ) {
	if ( ! idea ) {
		return null;
	}

	const handleCopy = () => {
		if ( copyCreativePrompt( idea.prompt ) ) {
			notify( {
				id: 'creative-prompt-copied',
				message: __( 'Prompt copied to clipboard.', 'elementor' ),
				type: 'success',
			} );

			return;
		}

		notify( {
			id: 'creative-prompt-copy-failed',
			message: __( 'Could not copy the prompt. Try selecting the text manually.', 'elementor' ),
			type: 'error',
		} );
	};

	const handleOpenAngie = () => {
		openCreativeInAngie( idea.prompt );
		onClose();
	};

	return (
		<Dialog fullWidth maxWidth="xs" open onClose={ onClose } aria-labelledby="creative-idea-dialog-title">
			<IconButton
				aria-label={ __( 'Close', 'elementor' ) }
				onClick={ onClose }
				sx={ { position: 'absolute', right: 8, top: 8, zIndex: 1 } }
			>
				<XIcon />
			</IconButton>
			<DialogContent sx={ { pt: 3 } }>
				<Stack spacing={ 2 }>
					<Typography id="creative-idea-dialog-title" variant="h6" component="h2">
						{ idea.title }
					</Typography>
					<Box
						sx={ {
							borderRadius: 1,
							overflow: 'hidden',
							bgcolor: 'action.hover',
							maxHeight: PREVIEW_MAX_HEIGHT,
						} }
					>
						<Image
							alt=""
							src={ idea.previewUrl }
							sx={ { width: '100%', maxHeight: PREVIEW_MAX_HEIGHT, objectFit: 'cover' } }
						/>
					</Box>
					<Typography variant="body2" color="text.secondary">
						{ idea.description }
					</Typography>
				</Stack>
			</DialogContent>
			<DialogActions sx={ { px: 3, pb: 2, justifyContent: 'flex-end', gap: 1 } }>
				<Button variant="outlined" onClick={ handleCopy }>
					{ __( 'Copy prompt', 'elementor' ) }
				</Button>
				<Button variant="contained" onClick={ handleOpenAngie }>
					{ __( 'Open in Angie', 'elementor' ) }
				</Button>
			</DialogActions>
		</Dialog>
	);
}