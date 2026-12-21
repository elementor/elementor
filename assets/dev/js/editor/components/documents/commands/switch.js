export class Switch extends $e.modules.CommandBase {
	validateArgs( args ) {
		this.requireArgument( 'id', args );
	}

	async apply( args ) {
		const { id, mode, onClose, shouldScroll = true, shouldNavigateToDefaultRoute = true, setAsInitial = false, shouldKeepPanel = false } = args;
		const previousId = elementor.documents.getCurrentId();

		if ( setAsInitial ) {
			// Will be removed by the attach-preview after the iframe has loaded.
			jQuery( '#elementor-preview-loading' ).show();
		}

		try {
			await $e.run( 'editor/documents/close', {
				id: previousId,
				mode,
				onClose,
				selector: args.selector,
				shouldKeepPanel,
			} );
		} catch ( error ) {
			// E.g. "Don't leave" in the unsaved-changes dialog: the current document stays open, so nothing else would hide it.
			this.hideLoader( setAsInitial );

			throw error;
		}

		try {
			await $e.run( 'editor/documents/open', { id, shouldScroll, shouldNavigateToDefaultRoute, selector: args.selector, setAsInitial, showRequestError: false } );
		} catch ( error ) {
			await this.recover( previousId, error, { shouldScroll, shouldNavigateToDefaultRoute, selector: args.selector, setAsInitial } );

			throw error;
		}

		elementor.getPanelView().getPages( 'menu' ).view.addExitItem();
	}

	// The target couldn't open (e.g. it was moved to Trash in another tab), and the current document was already closed.
	// Reopen it, the same way as switching back to it, so the user isn't left with no document under an endless loader.
	async recover( previousId, error, { shouldScroll, shouldNavigateToDefaultRoute, selector, setAsInitial } ) {
		elementor.notifications.showToast( { message: this.getOpenErrorMessage( error ) } );

		if ( elementor.documents.getCurrent() || ! previousId ) {
			this.hideLoader( setAsInitial );

			return;
		}

		try {
			await $e.run( 'editor/documents/open', { id: previousId, shouldScroll, shouldNavigateToDefaultRoute, selector, setAsInitial } );
		} catch {
			this.hideLoader( setAsInitial );
		}
	}

	hideLoader( setAsInitial ) {
		if ( setAsInitial ) {
			jQuery( '#elementor-preview-loading' ).hide();
		}
	}

	getOpenErrorMessage( error ) {
		// The server answered with its reason (e.g. "Not found." or "Access denied."): the item is gone or can't be edited.
		if ( 'string' === typeof error ) {
			return __( 'This item can’t be opened. It may have been moved to Trash or deleted.', 'elementor' );
		}

		// The request itself failed (connection lost, server error).
		if ( error && undefined !== error.readyState ) {
			return elementor.createAjaxErrorMessage( error );
		}

		return __( 'This item can’t be opened right now. Try again.', 'elementor' );
	}
}

export default Switch;
