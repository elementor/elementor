import { INVITATION_BODY_CLASS, POPOVER_CLASS, POPOVER_OFFSET } from './constants';
import { getPopoverSide } from './popover-utils';

const INVITATION_POPOVER_CLASS = `${ POPOVER_CLASS } ${ POPOVER_CLASS }--invitation`;

export const showInvitation = ( { driverFactory, invitation, onStart, onDismiss } ) => {
	if ( ! document.querySelector( invitation.selector ) ) {
		return null;
	}

	let isStarted = false;
	const invitationDriver = driverFactory( {
		allowClose: false,
		overlayOpacity: 0,
		popoverClass: INVITATION_POPOVER_CLASS,
		popoverOffset: POPOVER_OFFSET,
		stagePadding: 0,
		onDestroyed: () => {
			document.body.classList.remove( INVITATION_BODY_CLASS );

			if ( ! isStarted ) {
				onDismiss();
			}
		},
		onNextClick: () => {
			isStarted = true;
			invitationDriver.destroy();
			onStart();
		},
		onPrevClick: () => invitationDriver.destroy(),
	} );

	document.body.classList.add( INVITATION_BODY_CLASS );
	invitationDriver.highlight( {
		element: invitation.selector,
		popover: {
			description: invitation.description,
			nextBtnText: invitation.start_label,
			prevBtnText: invitation.dismiss_label,
			showButtons: [ 'next', 'previous' ],
			showProgress: false,
			side: getPopoverSide( 'right' ),
			align: 'start',
			title: invitation.title,
		},
	} );

	return {
		closeWithoutDismiss: () => {
			isStarted = true;
			invitationDriver.destroy();
		},
	};
};
