import { INVITATION_BODY_CLASS, POPOVER_CLASS, POPOVER_OFFSET } from './constants';
import { getPopoverSide } from './popover-utils';

const INVITATION_POPOVER_CLASS = `${ POPOVER_CLASS } ${ POPOVER_CLASS }--invitation`;

/**
 * A non-blocking driver.js popover offering to start a tour. Anchored to `invitation.selector` when given,
 * otherwise centered (the caller may reposition it in `onPopoverRender`).
 *
 * @param {Object}        options
 * @param {Function}      options.driverFactory
 * @param {Object}        options.invitation        `{ selector?, title, description, start_label, dismiss_label }`.
 * @param {Function}      options.onStart
 * @param {Function}      options.onDismiss
 * @param {Function|null} [options.onPopoverRender]
 * @return {{ closeWithoutDismiss: Function }|null}
 */
export const showInvitation = ( { driverFactory, invitation, onStart, onDismiss, onPopoverRender = null } ) => {
	if ( invitation.selector && ! document.querySelector( invitation.selector ) ) {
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
		...( onPopoverRender ? { onPopoverRender } : {} ),
	} );

	document.body.classList.add( INVITATION_BODY_CLASS );
	invitationDriver.highlight( {
		...( invitation.selector ? { element: invitation.selector } : {} ),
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
