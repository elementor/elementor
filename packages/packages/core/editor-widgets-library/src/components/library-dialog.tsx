import * as React from 'react';
import { CloseButton, Dialog, DialogContent, DialogHeader, DialogTitle } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { closeLibrary, useIsLibraryOpen } from '../library-open-state';
import { LibraryContent } from './library-content';

const TITLE_ID = 'widgets-library-title';

export function LibraryDialog() {
	const isOpen = useIsLibraryOpen();

	return (
		<Dialog
			fullScreen
			open={ isOpen }
			onClose={ closeLibrary }
			aria-labelledby={ TITLE_ID }
			PaperProps={ { sx: { borderRadius: 0 } } }
		>
			<DialogHeader>
				<DialogTitle id={ TITLE_ID } sx={ { flexGrow: 1 } }>
					{ __( 'Widgets library', 'elementor' ) }
				</DialogTitle>
				<CloseButton edge="end" aria-label={ __( 'Close', 'elementor' ) } onClick={ closeLibrary } />
			</DialogHeader>
			<DialogContent sx={ { p: 4 } }>
				<LibraryContent />
			</DialogContent>
		</Dialog>
	);
}
