export class Switch extends $e.modules.CommandBase {
	validateArgs( args ) {
		this.requireArgument( 'id', args );
	}

	apply( args ) {
		const { id, mode, onClose, shouldScroll = true, shouldNavigateToDefaultRoute = true, setAsInitial = false, shouldKeepPanel = false } = args,
			previousId = elementor.documents.getCurrentId();

		if ( setAsInitial ) {
			// Will be removed by the attach-preview after the iframe has loaded.
			jQuery( '#elementor-preview-loading' ).show();
		}

		return $e.run( 'editor/documents/close', {
			id: previousId,
			mode,
			onClose,
			selector: args.selector,
			shouldKeepPanel,
		} )
			.then( () => {
				return $e.run( 'editor/documents/open', { id, shouldScroll, shouldNavigateToDefaultRoute, selector: args.selector, setAsInitial, showRequestError: false } );
			} )
			.then( () => {
				elementor.getPanelView().getPages( 'menu' ).view.addExitItem();
			}, ( error ) => this.recover( error, previousId, { shouldScroll, shouldNavigateToDefaultRoute, setAsInitial } ) );
	}

	/**
	 * Closing was canceled or failed, or the target couldn't open. Always ends with the original error.
	 *
	 * @param {*}      error
	 * @param {number} previousId
	 * @param {{}}     openArgs
	 */
	recover( error, previousId, openArgs ) {
		const fail = () => {
			if ( openArgs.setAsInitial ) {
				jQuery( '#elementor-preview-loading' ).hide();
			}

			throw error;
		};

		// A document is still open, e.g. after "Don't leave" in the unsaved-changes dialog.
		if ( elementor.documents.getCurrent() ) {
			return fail();
		}

		elementor.notifications.showToast( { message: this.getOpenErrorMessage( error ) } );

		if ( ! previousId ) {
			return fail();
		}

		const initialId = elementor.documents.getInitialId(),
			reopenArgs = { ...openArgs };

		// The previous document is embedded in the initial one (e.g. a header inside a page), and the iframe still shows that page.
		// Undo the initial id the target's open set, and re-attach to the existing preview instead of reloading the header's own one.
		if ( openArgs.setAsInitial && previousId !== initialId ) {
			elementorCommon.ajax.addRequestConstant( 'initial_document_id', initialId );
			reopenArgs.setAsInitial = false;
		}

		// The previous document was already closed, so reopen it. When it's the initial one, the preview reload hides the loader.
		// No `selector`: the one in the switch args belongs to the target (e.g. a component instance), not to this document.
		return $e.run( 'editor/documents/open', { id: previousId, ...reopenArgs } )
			.then( () => {
				if ( openArgs.setAsInitial && ! reopenArgs.setAsInitial ) {
					jQuery( '#elementor-preview-loading' ).hide();
				}

				throw error;
			}, fail );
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
