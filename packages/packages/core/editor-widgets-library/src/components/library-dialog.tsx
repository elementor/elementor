import * as React from 'react';
import { CloseButton, Dialog, Stack } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { closeLibrary, useIsLibraryOpen } from '../library-open-state';
import { LibraryContent } from './library-content';

const DIALOG_MARGIN = '16px';

const PAPER_SX = {
	m: DIALOG_MARGIN,
	width: `calc(100% - 2 * ${ DIALOG_MARGIN })`,
	height: `calc(100% - 2 * ${ DIALOG_MARGIN })`,
	borderRadius: '16px',
	overflow: 'hidden',
};

export function LibraryDialog() {
	const isOpen = useIsLibraryOpen();

	return (
		<Dialog
			fullScreen
			open={ isOpen }
			onClose={ closeLibrary }
			PaperProps={ { 'aria-label': __( 'Widgets library', 'elementor' ), sx: PAPER_SX } }
		>
			<Stack direction="row" justifyContent="flex-end" sx={ { p: 2 } }>
				<CloseButton aria-label={ __( 'Close', 'elementor' ) } onClick={ closeLibrary } />
			</Stack>
			<LibraryContent />
		</Dialog>
	);
}
