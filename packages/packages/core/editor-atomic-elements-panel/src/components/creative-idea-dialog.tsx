import * as React from 'react';
import { isAngieAvailable } from '@elementor/editor-mcp';
import { XIcon } from '@elementor/icons';
import {
	Alert,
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
	onCopied?: () => void;
};

export function CreativeIdeaDialog( { idea, onClose, onCopied }: CreativeIdeaDialogProps ) {
	if ( ! idea ) {
		return null;
	}

	const handleCopy = async () => {
		const copied = await copyCreativePrompt( idea.prompt );

		if ( copied ) {
			onCopied?.();
		}
	};

	const handleOpenAngie = () => {
		openCreativeInAngie( idea.prompt );
		onClose();
	};

	const angieAvailable = isAngieAvailable();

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
					{ ! angieAvailable && (
						<Alert severity="info" variant="outlined">
							{ __(
								'Install Angie to open this prompt in the editor. You can still copy the prompt for any AI tool.',
								'elementor'
							) }
						</Alert>
					) }
				</Stack>
			</DialogContent>
			<DialogActions sx={ { px: 3, pb: 2, justifyContent: 'space-between' } }>
				<Button onClick={ onClose }>{ __( 'Cancel', 'elementor' ) }</Button>
				<Stack direction="row" spacing={ 1 }>
					<Button variant="outlined" onClick={ handleCopy }>
						{ __( 'Copy prompt', 'elementor' ) }
					</Button>
					<Button variant="contained" onClick={ handleOpenAngie }>
						{ __( 'Open in Angie', 'elementor' ) }
					</Button>
				</Stack>
			</DialogActions>
		</Dialog>
	);
}