export class Switch extends $e.modules.CommandBase {
	validateArgs( args ) {
		this.requireArgument( 'id', args );
	}

	async apply( args ) {
		const { id, mode, onClose, shouldScroll = true, shouldNavigateToDefaultRoute = true, setAsInitial = false, shouldKeepPanel = false } = args;

		// Check the target can open before closing the current document, so a failure leaves the user where they were.
		await this.requestTarget( id, setAsInitial );

		if ( setAsInitial ) {
			// Will be removed by the attach-preview after the iframe has loaded.
			jQuery( '#elementor-preview-loading' ).show();
		}

		try {
			await $e.run( 'editor/documents/close', {
				id: elementor.documents.getCurrentId(),
				mode,
				onClose,
				selector: args.selector,
				shouldKeepPanel,
			} );

			await $e.run( 'editor/documents/open', { id, shouldScroll, shouldNavigateToDefaultRoute, selector: args.selector, setAsInitial } );
		} catch ( error ) {
			// E.g. "Don't leave" in the unsaved-changes dialog: nothing will load, so nothing else would hide it.
			if ( setAsInitial ) {
				jQuery( '#elementor-preview-loading' ).hide();
			}

			throw error;
		}

		elementor.getPanelView().getPages( 'menu' ).view.addExitItem();
	}

	async requestTarget( id, setAsInitial ) {
		try {
			// `open` clears the cache and asks the server when `setAsInitial` is set, so check the same thing (e.g. trashed in another tab).
			// Otherwise `open` uses the cache, and so does this check, which keeps switches like closing Site settings fast.
			if ( setAsInitial ) {
				elementor.documents.invalidateCache( id );
			}

			// Same request (and cache) as `editor/documents/open`, without the default error `alert()`: the toast below explains it.
			await elementorCommon.ajax.load( { ...elementor.documents.getRequestArgs( id ), error: () => {} }, true );
		} catch ( error ) {
			elementor.notifications.showToast( { message: this.getOpenErrorMessage( error ) } );

			throw error;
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
