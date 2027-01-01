import { dismissNotification, notify } from '@elementor/editor-notifications';
import { __, sprintf } from '@wordpress/i18n';

import { closeLibrary } from '../library-open-state';
import { type LibraryWidget } from '../types';
import { showMyWidgets } from './show-my-widgets';

export function notifyImported( { id, title }: LibraryWidget ) {
	const notificationId = `widgets-library-imported-${ id }`;

	notify( {
		id: notificationId,
		type: 'success',
		message: sprintf(
			/* translators: %s: widget title. */
			__( '%s was added to My widgets', 'elementor' ),
			title
		),
		additionalActionProps: [
			{
				size: 'small',
				variant: 'text',
				color: 'success',
				children: __( 'Show in My widgets', 'elementor' ),
				onClick: () => {
					dismissNotification( notificationId );
					closeLibrary();
					showMyWidgets();
				},
			},
		],
	} );
}

export function notifyImportFailed( { id, title }: LibraryWidget ) {
	notify( {
		id: `widgets-library-import-failed-${ id }`,
		type: 'error',
		message: sprintf(
			/* translators: %s: widget title. */
			__( '%s could not be added. Try again.', 'elementor' ),
			title
		),
	} );
}
