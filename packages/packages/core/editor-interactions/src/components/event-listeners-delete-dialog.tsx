import * as React from 'react';
import { closeDialog, ConfirmationDialog, openDialog } from '@elementor/editor-ui';
import { AlertTriangleFilledIcon } from '@elementor/icons';
import { __, sprintf } from '@wordpress/i18n';

type EventListenersDeleteDialogProps = {
	events: string[];
	onClose: () => void;
	onConfirm: () => void;
};

export function EventListenersDeleteDialog( { events, onClose, onConfirm }: EventListenersDeleteDialogProps ) {
	return (
		<ConfirmationDialog open onClose={ onClose }>
			<ConfirmationDialog.Title icon={ AlertTriangleFilledIcon } iconColor="secondary">
				{ __( 'Delete this interaction?', 'elementor' ) }
			</ConfirmationDialog.Title>
			<ConfirmationDialog.Content>
				<ConfirmationDialog.ContentText>
					{ sprintf(
						/* translators: %s: comma separated event names */
						__( 'Other interactions listen to %s. They will stop running.', 'elementor' ),
						events.join( ', ' )
					) }
				</ConfirmationDialog.ContentText>
			</ConfirmationDialog.Content>
			<ConfirmationDialog.Actions
				onClose={ onClose }
				onConfirm={ onConfirm }
				confirmLabel={ __( 'Delete', 'elementor' ) }
				color="error"
			/>
		</ConfirmationDialog>
	);
}

export function openEventListenersDeleteDialog( events: string[], onConfirm: () => void ) {
	const handleConfirm = () => {
		closeDialog();
		onConfirm();
	};

	openDialog( {
		component: <EventListenersDeleteDialog events={ events } onClose={ closeDialog } onConfirm={ handleConfirm } />,
	} );
}
