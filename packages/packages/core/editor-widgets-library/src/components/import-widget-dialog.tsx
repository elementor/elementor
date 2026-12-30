import * as React from 'react';
import { useId, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogHeader, DialogTitle } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { closeLibrary } from '../library-open-state';
import { type LibraryWidget } from '../types';
import { showMyWidgets } from '../utils/show-my-widgets';
import { ImportButton } from './import-button';
import { ImportWidgetDetails } from './import-widget-details';
import { LibraryMessage } from './library-message';

const DIALOG_WIDTH = 812;
const CONTENT_HEIGHT = 450;

type ImportWidgetDialogProps = {
	widget: LibraryWidget;
	onClose: () => void;
};

export function ImportWidgetDialog( { widget, onClose }: ImportWidgetDialogProps ) {
	const titleId = useId();
	const [ isImported, setIsImported ] = useState( false );

	const handleShowInMyWidgets = () => {
		onClose();
		closeLibrary();
		showMyWidgets();
	};

	return (
		<Dialog
			open
			onClose={ onClose }
			maxWidth={ false }
			aria-labelledby={ titleId }
			PaperProps={ { sx: { width: DIALOG_WIDTH } } }
		>
			<DialogHeader logo={ false } onClose={ onClose }>
				<DialogTitle id={ titleId }>
					{ isImported
						? __( 'Widget added to your site', 'elementor' )
						: __( 'Add this widget to your site?', 'elementor' ) }
				</DialogTitle>
			</DialogHeader>
			{ isImported ? (
				<DialogContent dividers>
					<LibraryMessage
						role="status"
						title={ sprintf(
							/* translators: %s: widget title. */
							__( '%s is saved to My widgets', 'elementor' ),
							widget.title
						) }
						description={ __( 'Drag it from the My widgets panel onto any page to use it.', 'elementor' ) }
					/>
				</DialogContent>
			) : (
				<DialogContent dividers sx={ { p: 0, minHeight: CONTENT_HEIGHT, maxHeight: '70vh', display: 'flex' } }>
					<ImportWidgetDetails widget={ widget } />
				</DialogContent>
			) }
			<DialogActions>
				<Button color="secondary" onClick={ onClose }>
					{ isImported ? __( 'Done', 'elementor' ) : __( 'Cancel', 'elementor' ) }
				</Button>
				{ isImported ? (
					<Button variant="contained" color="secondary" onClick={ handleShowInMyWidgets }>
						{ __( 'Show in My widgets', 'elementor' ) }
					</Button>
				) : (
					<ImportButton variant="contained" onClick={ () => setIsImported( true ) } />
				) }
			</DialogActions>
		</Dialog>
	);
}
